// LiPower stations report through the Solar of Things portal (solar.siseli.com), which has no
// official partner API: this signs requests the way the portal's own pages do. Read-only.
import { createHash, createHmac, randomBytes } from "node:crypto";
import {
  lipowerCapacityKwp,
  lipowerObject,
  lipowerReading,
  type LipowerRow,
} from "@/lib/desk/telemetry/lipower-data";
import type { Reading } from "@/lib/desk/telemetry/types";

const HOST = "https://solar.siseli.com";
// Public client identifiers shipped in the portal's own pages; they are not account credentials.
const APP_ID = "rBrTRfAPXz";
const APP_KEY_SEALED = "I4D0KRr2339z3pQ/at91V9BpFAOe54DaTafwSm6suIQ=";

export type LipowerStation = { id: string; name: string; capacityKwp: number | null };
type Session = { token: string; until: number };

// Only finished values are kept between requests; a pending promise belongs to the request that made it.
let appKey: string | null = null;
let session: Session | null = null;

/** The portal seals its client key with AES-CBC and zero padding, which WebCrypto only opens once a padding block is appended. */
async function clientKey(): Promise<string> {
  const digest = createHash("md5").update(APP_ID).digest("hex");
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(digest.slice(0, 16)), "AES-CBC", false, [
    "encrypt",
    "decrypt",
  ]);
  const sealed = Uint8Array.from(atob(APP_KEY_SEALED), (c) => c.charCodeAt(0));
  const pad = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-CBC", iv: sealed.slice(-16) }, key, new Uint8Array(0)),
  );
  const all = new Uint8Array(sealed.length + pad.length);
  all.set(sealed);
  all.set(pad, sealed.length);
  const plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: text.encode(digest.slice(16)) }, key, all);
  return new TextDecoder().decode(plain).replaceAll(String.fromCharCode(0), "");
}

async function signed(body: string): Promise<Record<string, string>> {
  appKey ??= await clientKey();
  const nonce = randomBytes(16).toString("hex");
  const hash = createHash("sha256").update(body).digest("hex");
  const query = `IOT-Open-AppID=${APP_ID}&IOT-Open-Body-Hash=${hash}&IOT-Open-Nonce=${nonce}`;
  const sign = createHash("md5")
    .update(createHmac("sha256", appKey).update(btoa(query)).digest())
    .digest("hex");
  return {
    "IOT-Open-AppID": APP_ID,
    "IOT-Open-Nonce": nonce,
    "IOT-Open-Body-Hash": hash,
    "IOT-Open-Sign": sign,
  };
}

const BASE = {
  Accept: "application/json",
  "Content-Type": "application/json; charset=utf-8",
  Origin: HOST,
  Referer: `${HOST}/`,
};

async function parsed(res: Response): Promise<LipowerRow> {
  if (!res.ok) throw new Error(`تعذر اتصال Solar of Things (${res.status})`);
  try {
    return lipowerObject(await res.json());
  } catch {
    throw new Error("أعادت Solar of Things رداً غير مفهوم");
  }
}

/** One credential submission per session; a rejection is reported, never retried. */
async function login(): Promise<Session> {
  const account = process.env["LIPOWER_ACCOUNT"],
    password = process.env["LIPOWER_PASSWORD"];
  if (!account || !password) throw new Error("أضف حساب Solar of Things في الحقول الآمنة أولاً");
  const body = JSON.stringify({
    account: account.trim(),
    password: createHash("md5").update(password).digest("hex"),
  });
  const data = await parsed(
    await fetch(`${HOST}/apis/login/account`, {
      method: "POST",
      body,
      headers: { ...BASE, ...(await signed(body)) },
      signal: AbortSignal.timeout(20_000),
    }),
  );
  const payload = lipowerObject(data["data"]);
  const token = payload["accessToken"] ?? payload["iotToken"] ?? payload["token"];
  if (Number(data["code"] ?? 0) !== 0 || typeof token !== "string" || !token)
    throw new Error("رفضت Solar of Things الدخول؛ تحقق من اسم الحساب وكلمة المرور");
  const expires = Date.parse(String(payload["accessTokenWillExpiredAt"] ?? payload["accessTokenExpiredAt"] ?? ""));
  // Reuse a session inside one worker only, and never past the provider's own expiry.
  const until = Math.min(Number.isFinite(expires) ? expires - 300_000 : Infinity, Date.now() + 20 * 60_000);
  return { token, until };
}

async function call(path: string, init: { body?: unknown; query?: Record<string, string> }): Promise<LipowerRow> {
  for (let attempt = 0; ; attempt++) {
    if (!session || session.until <= Date.now()) session = await login();
    const url = new URL(path, HOST);
    for (const [k, v] of Object.entries(init.query ?? {})) url.searchParams.set(k, v);
    const data = await parsed(
      await fetch(url, {
        method: init.body === undefined ? "GET" : "POST",
        ...(init.body === undefined ? {} : { body: JSON.stringify(init.body) }),
        headers: { ...BASE, "IOT-Token": session.token, "IOT-Time-Zone": "Asia/Aden" },
        signal: AbortSignal.timeout(20_000),
      }),
    );
    // Code 8 is an expired session: sign in once more, then report the failure.
    if (Number(data["code"]) === 8 && attempt === 0) {
      session = null;
      continue;
    }
    if (Number(data["code"] ?? 0) !== 0) throw new Error(`Solar of Things: تعذر جلب البيانات (${String(data["code"])})`);
    return data;
  }
}

async function pages(path: string, extra: Record<string, unknown>): Promise<LipowerRow[]> {
  const out: LipowerRow[] = [];
  for (let page = 1; page <= 20; page++) {
    const data = lipowerObject((await call(path, { body: { page, count: 50, ...extra } }))["data"]);
    const rows = Array.isArray(data["list"]) ? data["list"].map(lipowerObject) : [];
    out.push(...rows);
    const total = Number(data["total"]);
    if (rows.length < 50 || (Number.isFinite(total) && out.length >= total)) return out;
  }
  throw new Error("لم تكتمل قائمة Solar of Things؛ لم يتم حفظ قائمة جزئية");
}

export async function lipowerStations(): Promise<LipowerStation[]> {
  return (await pages("/apis/station/list", {}))
    .filter((s) => s["id"] != null && s["id"] !== "")
    .map((s) => ({
      id: String(s["id"]),
      name: String(s["name"] ?? s["id"]).trim(),
      capacityKwp: lipowerCapacityKwp(s["installedCapacity"] ?? s["capacity"]),
    }));
}

let listed: { at: number; rows: LipowerRow[] } | null = null;
/** Every device in the account in one list, kept for a minute so a polling round asks once. */
export async function lipowerAccountDevices(): Promise<LipowerRow[]> {
  if (listed && Date.now() - listed.at < 60_000) return listed.rows;
  const rows = await pages("/apis/device/list", {});
  listed = { at: Date.now(), rows };
  return rows;
}

export const lipowerDevices = async (stationId: string): Promise<LipowerRow[]> =>
  (await lipowerAccountDevices()).filter((d) => String(d["stationId"]) === stationId);

/** Live reading of a station from each connected device's own energy-flow view. */
export async function lipowerStationReading(stationId: string): Promise<Reading> {
  const devices = await lipowerDevices(stationId);
  if (!devices.length) throw new Error("لا توجد أجهزة لهذه المحطة في حساب Solar of Things");
  const online = devices.filter((d) => d["isOnline"] === true && d["id"] != null);
  if (!online.length) throw new Error("المحطة غير متصلة بـ Solar of Things حالياً");
  const flows: LipowerRow[] = [];
  for (const d of online)
    flows.push(
      lipowerObject(
        (
          await call("/apis/deviceState/simple/energy/flow/v1", {
            query: { deviceId: String(d["id"]), dataSource: "1" },
          })
        )["data"],
      ),
    );
  return lipowerReading(devices, flows);
}
