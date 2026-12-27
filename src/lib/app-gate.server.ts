import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { deleteCookie, getCookie, getRequestHeader, setResponseHeader, useSession } from "@tanstack/react-start/server";
import { GATE_PW } from "./app-gate";

const COOKIE = "actes-app-gate";
const cookie = { httpOnly: true, secure: true, sameSite: "none" as const, partitioned: true, path: "/" };
const digest = (value: string) => createHash("sha256").update(value).digest();
const hash = (value: string) => digest(value).toString("hex");
const same = (input: string, expected: string | undefined) => Boolean(expected) && timingSafeEqual(digest(input), digest(expected ?? ""));

/** The one entry code: the shared team password, which must differ from the administrator password. */
function entryCode() {
  const code = process.env["DESK_TEAM_PASSWORD"];
  return code && code.length >= 12 && !same(code, process.env["DASHBOARD_PASSWORD"]) ? code : null;
}
const version = (code: string) => hash("actes-app-gate:" + code);

function gateSession() {
  const secret = process.env["QUOTE_SESSION_SECRET"];
  if (!secret || secret.length < 32) throw new Error("تعذر الدخول الآن");
  return useSession<{ version?: string }>({ name: COOKIE, password: secret, maxAge: 365 * 24 * 60 * 60, cookie });
}

/** True when this browser entered the current entry code; changing the code locks every device again. */
export async function appUnlocked(): Promise<boolean> {
  const code = entryCode();
  if (!code || !getCookie(COOKIE)) return false;
  return same((await gateSession()).data.version ?? "", version(code));
}

const PASS_DAYS = 30;
function passSignature(code: string, expires: number): string | null {
  const secret = process.env["QUOTE_SESSION_SECRET"];
  if (!secret || secret.length < 32) return null;
  return createHmac("sha256", secret).update(`launcher-order:${version(code)}:${expires}`).digest("hex");
}

/** A pass for the phone app that allows one thing only: saving the order of the app list. Changing the entry code cancels it. */
export function mintOrderPass(now = Date.now()): string | null {
  const code = entryCode();
  if (!code) return null;
  const expires = now + PASS_DAYS * 24 * 60 * 60 * 1000;
  const signature = passSignature(code, expires);
  return signature ? `${expires}.${signature}` : null;
}

export function orderPassValid(pass: string, now = Date.now()): boolean {
  const [expiresText = "", signature = ""] = pass.split(".");
  const expires = Number(expiresText);
  const code = entryCode();
  if (!code || !signature || !Number.isSafeInteger(expires) || expires < now) return false;
  return same(signature, passSignature(code, expires) ?? undefined);
}

/** Staff capability: the administrator password, or the entry cookie when the browser sends the gate marker. */
export async function staffAccess(pw: string, adminPassword = process.env["DASHBOARD_PASSWORD"]): Promise<boolean> {
  if (same(pw, adminPassword)) return true;
  return pw === GATE_PW && (await appUnlocked());
}

/** Administrator-only capability: the entry code never satisfies it. */
export function adminAccess(pw: string, adminPassword = process.env["DASHBOARD_PASSWORD"]): boolean {
  return same(pw, adminPassword);
}

export async function unlockApp(input: string): Promise<{ ok: boolean; message: string }> {
  setResponseHeader("Cache-Control", "private, no-store");
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const addressKey = hash("shared:app-gate:" + (getRequestHeader("cf-connecting-ip") ?? "none"));
  const sharedKey = hash("shared:app-gate");
  for (const [key, limit, seconds] of [[addressKey, 30, 900], [sharedKey, 3000, 3600]] as const) {
    const { data, error } = await db.rpc("take_desk_team_attempt", { _key: key, _limit: limit, _seconds: seconds });
    if (error || data !== true) return { ok: false, message: "محاولات كثيرة؛ حاول لاحقًا." };
  }
  const code = entryCode();
  if (!code) return { ok: false, message: "رمز الدخول غير مهيأ بعد." };
  if (!same(input, code)) return { ok: false, message: "رمز الدخول غير صحيح." };
  await db.from("desk_device_login_limits").delete().eq("key", addressKey);
  await db.rpc("return_desk_team_attempt", { _key: sharedKey });
  await (await gateSession()).update({ version: version(code) });
  return { ok: true, message: "" };
}

export async function lockApp(): Promise<void> {
  if (!getCookie(COOKIE)) return;
  await (await gateSession()).clear();
  deleteCookie(COOKIE, cookie);
}
