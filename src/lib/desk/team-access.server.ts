import { createHash } from "node:crypto";
import { deleteCookie, getCookie, getRequestHeader, setResponseHeader, useSession } from "@tanstack/react-start/server";
import { passwordMatches, quoteSession } from "./quote-access.server";
import { findTeamMember, teamMemberActive } from "./user-team.server";

const hash = (value: string) => createHash("sha256").update(value).digest("hex");
function expectedPassword() {
  const password = process.env["DESK_TEAM_PASSWORD"];
  return password && password.length >= 12 && !passwordMatches(password, process.env["DASHBOARD_PASSWORD"]) ? password : null;
}

export async function teamSessionActive(teamId: string, passwordVersion: string | undefined) {
  const expected = expectedPassword();
  return Boolean(expected && passwordVersion && passwordMatches(passwordVersion, hash(expected)) && await teamMemberActive(teamId));
}

type RememberedTeam = { teamId?: string; teamPasswordVersion?: string };
export function rememberedTeamSession() {
  const secret = process.env["QUOTE_SESSION_SECRET"];
  if (!secret || secret.length < 32) throw new Error("تعذر الدخول الآن");
  return useSession<RememberedTeam>({
    name: "actes-remembered-team",
    password: secret,
    maxAge: 365 * 24 * 60 * 60,
    cookie: { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" },
  });
}

export async function clearRememberedTeamSession() {
  await (await rememberedTeamSession()).clear();
  deleteCookie("actes-remembered-team", { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" });
}

/** Restore only the shared team capability, never customer or administrator rights. */
export async function restoreTeamSession(secret: string | undefined) {
  setResponseHeader("Cache-Control", "private, no-store");
  const session = await quoteSession(secret);
  if (session.data.mode === "admin") return false;
  if (!(session.data.mode === "user" && !session.data.customer && session.data.teamId) && !getCookie("actes-remembered-team")) return false;
  const remembered = await rememberedTeamSession();
  const current = session.data.mode === "user" && !session.data.customer && session.data.teamId
    ? session.data : remembered.data;
  if (!current.teamId || !current.teamPasswordVersion || !(await teamSessionActive(current.teamId, current.teamPasswordVersion))) {
    if (remembered.data.teamId) await clearRememberedTeamSession();
    return false;
  }
  const verified = { teamId: current.teamId, teamPasswordVersion: current.teamPasswordVersion };
  // Renew the remembered device on use; normal quote/customer/admin expiry stays unchanged.
  await remembered.update(verified);
  const quoteIds = session.data.customer ? [] : session.data.quoteIds ?? [];
  if (session.data.customer || !session.data.teamId) await session.clear();
  await session.update({ mode: "user", ...verified, quoteIds });
  return true;
}

export async function enterTeam(phone: string, password: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const { supabaseAdmin: db } = await import("./db.server");
  const addressKey = hash("shared:desk-team:" + (getRequestHeader("cf-connecting-ip") ?? "none"));
  const sharedKey = hash("shared:desk-team");
  for (const [key, limit, seconds] of [[addressKey, 30, 900], [sharedKey, 3000, 3600]] as const) {
    const { data, error } = await db.rpc("take_desk_team_attempt", { _key: key, _limit: limit, _seconds: seconds });
    if (error || data !== true) throw new Error("محاولات كثيرة؛ حاول لاحقًا.");
  }
  const expected = expectedPassword();
  if (!expected) throw new Error("دخول الفريق غير مهيأ؛ يحتاج كلمة منفصلة عن المسؤول من 12 حرفًا على الأقل.");
  // Do not reveal whether a phone is registered before checking the shared gate.
  if (!passwordMatches(password, expected)) throw new Error("تعذر الدخول؛ تأكد من رقم الهاتف وكلمة المرور.");
  const member = await findTeamMember(phone);
  if (!member) throw new Error("تعذر الدخول؛ تأكد من رقم الهاتف وكلمة المرور.");
  const removed = await db.from("desk_device_login_limits").delete().eq("key", addressKey);
  const returned = await db.rpc("return_desk_team_attempt", { _key: sharedKey });
  if (removed.error || returned.error) throw new Error("تعذر الدخول الآن.");
  return openTeamSession(member.id, expected);
}

async function openTeamSession(teamId: string, expected: string) {
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  await session.clear();
  await session.update({ mode: "user", teamId, teamPasswordVersion: hash(expected), quoteIds: [] });
  await (await rememberedTeamSession()).update({ teamId, teamPasswordVersion: hash(expected) });
  return { mode: "user" as const };
}

/** A browser that already entered the app entry code names its registered phone once; quotes then carry that member. */
export async function enterTeamByEntryCode(phone: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const { appUnlocked } = await import("@/lib/app-gate.server");
  if (!(await appUnlocked())) throw new Error("أدخل رمز الدخول أولًا.");
  const expected = expectedPassword();
  if (!expected) throw new Error("دخول الفريق غير مهيأ.");
  const { supabaseAdmin: db } = await import("./db.server");
  const addressKey = hash("shared:desk-team-phone:" + (getRequestHeader("cf-connecting-ip") ?? "none"));
  const { data, error } = await db.rpc("take_desk_team_attempt", { _key: addressKey, _limit: 30, _seconds: 900 });
  if (error || data !== true) throw new Error("محاولات كثيرة؛ حاول لاحقًا.");
  const member = await findTeamMember(phone);
  if (!member) throw new Error("هذا الرقم غير مسجّل في فريق الإدارة.");
  await db.from("desk_device_login_limits").delete().eq("key", addressKey);
  return openTeamSession(member.id, expected);
}

/** Reopen the administration path for a device that already named its phone, even after an administrator section was used. */
export async function resumeTeamDevice(secret: string | undefined) {
  const session = await quoteSession(secret);
  if (session.data.mode === "admin") {
    if (!getCookie("actes-remembered-team")) return false;
    await session.clear();
  }
  return restoreTeamSession(secret);
}
