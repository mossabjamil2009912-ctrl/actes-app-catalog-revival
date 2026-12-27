// Sunsynk stations report through the Sunsynk Connect portal (api.sunsynk.net), the service behind
// the Sunsynk Connect app: this signs in the way the portal's own pages do. Read-only.
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import {
  sunsynkConnected,
  sunsynkObject,
  sunsynkReading,
  type SunsynkRow,
} from "@/lib/desk/telemetry/sunsynk-data";
import type { Reading } from "@/lib/desk/telemetry/types";

const HOST = "https://api.sunsynk.net";
// Public client identifiers shipped in the portal's own pages; they are not account credentials.
const SOURCE = "sunsynk";
const CLIENT_ID = "csp-web";
const PAGE = 50;

export type SunsynkStation = { id: string; name: string; capacityKwp: number | null };
type Session = { token: string; until: number };

// Only finished values are kept between requests; a pending promise belongs to the request that made it.
let session: Session | null = null;

const md5 = (text: string) => createHash("md5").update(text).digest("hex");
const BASE = { Accept: "application/json", "Content-Type": "application/json" };

/**
 * The portal wants the password sealed with its public key (RSA, PKCS#1 v1.5), which WebCrypto does
 * not offer: the key's numbers are read through WebCrypto and the public operation is done here.
 */
export async function sealForSunsynk(publicKey: string, text: string): Promise<string> {
  const der = Buffer.from(publicKey.replace(/\s+/g, ""), "base64");
  const key = await crypto.subtle.importKey("spki", der, { name: "RSA-OAEP", hash: "SHA-256" }, true, ["encrypt"]);
  const jwk = await crypto.subtle.exportKey("jwk", key);
  if (!jwk.n || !jwk.e) throw new Error("أعاد Sunsynk Connect مفتاحاً غير صالح");
  const nBytes = Buffer.from(jwk.n, "base64url");
  const big = (bytes: Uint8Array) => BigInt(`0x${Buffer.from(bytes).toString("hex") || "0"}`);
  const n = big(nBytes),
    e = big(Buffer.from(jwk.e, "base64url"));
  const message = new TextEncoder().encode(text);
  const size = nBytes.length;
  if (message.length > size - 11) throw new Error("كلمة مرور Sunsynk Connect أطول من المسموح");
  const block = new Uint8Array(size);
  block[1] = 2;
  const fill = crypto.getRandomValues(new Uint8Array(size - message.length - 3));
  // The filler must not contain a zero byte: zero marks where the message starts.
  for (let i = 0; i < fill.length; i++) block[2 + i] = (fill[i] ?? 0) || 1 + (i % 255);
  block.set(message, size - message.length);
  let result = 1n,
    base = big(block) % n;
  for (let power = e; power > 0n; power >>= 1n) {
    if (power & 1n) result = (result * base) % n;
    base = (base * base) % n;
  }
  return Buffer.from(result.toString(16).padStart(size * 2, "0"), "hex").toString("base64");
}

async function parsed(res: Response): Promise<SunsynkRow> {
  if (!res.ok && res.status !== 401) throw new Error(`تعذر اتصال Sunsynk Connect (${res.status})`);
  try {
    return { ...sunsynkObject(await res.json()), httpStatus: res.status };
  } catch {
    if (res.status === 401) return { httpStatus: 401 };
    throw new Error("أعاد Sunsynk Connect رداً غير مفهوم");
  }
}

/** One credential submission per session; a rejection is reported, never retried. */
async function login(): Promise<Session> {
  const username = process.env["SUNSYNK_USERNAME"],
    password = process.env["SUNSYNK_PASSWORD"];
  if (!username || !password) throw new Error("أضف حساب Sunsynk Connect في الحقول الآمنة أولاً");
  const keyNonce = Date.now();
  const keyUrl = new URL("/anonymous/publicKey", HOST);
  keyUrl.searchParams.set("nonce", String(keyNonce));
  keyUrl.searchParams.set("source", SOURCE);
  keyUrl.searchParams.set("sign", md5(`nonce=${keyNonce}&source=${SOURCE}POWER_VIEW`));
  const keyReply = await parsed(await fetch(keyUrl, { headers: BASE, signal: AbortSignal.timeout(20_000) }));
  const publicKey = keyReply["data"];
  if (keyReply["success"] !== true || typeof publicKey !== "string" || !publicKey)
    throw new Error("لم يُعد Sunsynk Connect مفتاح الدخول");
  const nonce = Date.now();
  const data = await parsed(
    await fetch(new URL("/oauth/token/new", HOST), {
      method: "POST",
      headers: BASE,
      body: JSON.stringify({
        username: username.trim(),
        password: await sealForSunsynk(publicKey, password),
        grant_type: "password",
        client_id: CLIENT_ID,
        source: SOURCE,
        nonce,
        sign: md5(`nonce=${nonce}&source=${SOURCE}${publicKey.slice(0, 10)}`),
      }),
      signal: AbortSignal.timeout(20_000),
    }),
  );
  const payload = sunsynkObject(data["data"]);
  const token = payload["access_token"];
  if (data["success"] !== true || typeof token !== "string" || !token)
    throw new Error("رفض Sunsynk Connect الدخول؛ تحقق من البريد وكلمة المرور");
  const life = Number(payload["expires_in"]);
  // Reuse a session inside one worker only, and never past the provider's own expiry.
  const until = Math.min(
    Number.isFinite(life) && life > 0 ? Date.now() + life * 1000 - 300_000 : Infinity,
    Date.now() + 20 * 60_000,
  );
  return { token, until };
}

async function call(path: string, query: Record<string, string | number> = {}): Promise<unknown> {
  for (let attempt = 0; ; attempt++) {
    if (!session || session.until <= Date.now()) session = await login();
    const url = new URL(path, HOST);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, String(v));
    const data = await parsed(
      await fetch(url, {
        headers: { ...BASE, Authorization: `Bearer ${session.token}` },
        signal: AbortSignal.timeout(20_000),
      }),
    );
    // A refused session is renewed once, then the failure is reported.
    if (data["httpStatus"] === 401) {
      session = null;
      if (attempt === 0) continue;
      throw new Error("رفض Sunsynk Connect الجلسة");
    }
    if (data["success"] !== true) throw new Error(`Sunsynk Connect: تعذر جلب البيانات (${String(data["code"] ?? "")})`);
    return data["data"];
  }
}

async function pages(path: string, extra: Record<string, string | number>): Promise<SunsynkRow[]> {
  const out: SunsynkRow[] = [];
  for (let page = 1; page <= 40; page++) {
    const data = sunsynkObject(await call(path, { page, limit: PAGE, ...extra }));
    const rows = Array.isArray(data["infos"]) ? data["infos"].map(sunsynkObject) : [];
    out.push(...rows);
    const total = Number(data["total"]);
    // The portal may send smaller pages than asked for, so its own total decides when the list is whole.
    if (!rows.length || (Number.isFinite(total) ? out.length >= total : rows.length < PAGE)) return out;
  }
  throw new Error("لم تكتمل قائمة Sunsynk Connect؛ لم يتم حفظ قائمة جزئية");
}

export async function sunsynkStations(): Promise<SunsynkStation[]> {
  return (await pages("/api/v1/plants", { name: "", status: "" }))
    .filter((p) => p["id"] != null && p["id"] !== "")
    .map((p) => ({
      id: String(p["id"]),
      name: String(p["name"] ?? p["id"]).trim(),
      // The list carries no installed size, so the expected production is left for the team to enter.
      capacityKwp: null,
    }));
}

let listed: { at: number; rows: SunsynkRow[] } | null = null;
/** Every inverter in the account in one list, kept for a minute so a polling round asks once. */
export async function sunsynkAccountInverters(): Promise<SunsynkRow[]> {
  if (listed && Date.now() - listed.at < 60_000) return listed.rows;
  const rows = await pages("/api/v1/inverters", {
    total: 0,
    status: -1,
    sn: "",
    plantId: "",
    type: -2,
    softVer: "",
    hmiVer: "",
    agentCompanyId: -1,
    gsn: "",
  });
  listed = { at: Date.now(), rows };
  return rows;
}

export const sunsynkInverters = async (stationId: string): Promise<SunsynkRow[]> =>
  (await sunsynkAccountInverters()).filter((i) => String(sunsynkObject(i["plant"])["id"]) === stationId);

/** Live reading of a station from each connected inverter's own energy-flow and battery views. */
export async function sunsynkStationReading(stationId: string): Promise<Reading> {
  const inverters = await sunsynkInverters(stationId);
  if (!inverters.length) throw new Error("لا توجد أجهزة لهذه المحطة في حساب Sunsynk Connect");
  const now = Date.now();
  const online = inverters.filter((i) => sunsynkConnected(i, now) && i["sn"]);
  if (!online.length) throw new Error("المحطة غير متصلة بـ Sunsynk Connect حالياً");
  const views = await Promise.all(
    online.map(async (i) => {
      const sn = encodeURIComponent(String(i["sn"]));
      const [flow, battery] = await Promise.all([
        call(`/api/v1/inverter/${sn}/flow`),
        // A station without a battery view still reports its powers.
        call(`/api/v1/inverter/battery/${sn}/realtime`, { sn: String(i["sn"]), lan: "en" }).catch(() => null),
      ]);
      return { flow: sunsynkObject(flow), battery: sunsynkObject(battery) };
    }),
  );
  return sunsynkReading(
    online,
    views.map((v) => v.flow),
    views.map((v) => v.battery),
  );
}
