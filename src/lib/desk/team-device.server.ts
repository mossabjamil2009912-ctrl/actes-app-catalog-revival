import { createHash, randomBytes } from "node:crypto";
import { getCookie, getRequestHeader, setCookie, setResponseHeader } from "@tanstack/react-start/server";
import { approvedTeamDevice } from "./team-device";
import { findTeamMember, teamMemberActive } from "./user-team.server";
import { passwordMatches, quoteSession } from "./quote-access.server";

const COOKIE = "actes-team-device";
const hash = (value: string) => createHash("sha256").update(value).digest("hex");

export async function deviceSessionActive(teamId: string, deviceId: string | undefined) {
  if (!deviceId || !(await teamMemberActive(teamId))) return false;
  const { supabaseAdmin: db } = await import("./db.server");
  const { data, error } = await db.from("desk_team_devices").select("id,team_id,status,expires_at").eq("id", deviceId).maybeSingle();
  return !error && approvedTeamDevice(data, teamId);
}

async function limit(key: string) {
  const { supabaseAdmin: db } = await import("./db.server");
  const { data, error } = await db.rpc("take_desk_device_attempt", { _key: hash(key) });
  if (error || data !== true) throw new Error("طلبات كثيرة؛ حاول بعد ربع ساعة.");
}

export async function requireDeviceAdmin(pw: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  await limit("admin:" + (getRequestHeader("cf-connecting-ip") ?? "none"));
  if (!passwordMatches(pw, process.env["DASHBOARD_PASSWORD"])) throw new Error("كلمة المرور غير صحيحة");
}

export async function enterTeamDevice(phone: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  await limit("request:" + (getRequestHeader("cf-connecting-ip") ?? "none"));
  const member = await findTeamMember(phone);
  if (!member) throw new Error("تعذر الدخول؛ تأكد من الرقم وتواصل مع المسؤول.");
  const { supabaseAdmin: db } = await import("./db.server");
  let token = getCookie(COOKIE);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) {
    token = randomBytes(32).toString("hex");
    setCookie(COOKIE, token, { httpOnly: true, secure: true, sameSite: "none", path: "/", maxAge: 180 * 86400 });
  }
  const tokenHash = hash(token);
  let result = await db.from("desk_team_devices").select("id,team_id,status,expires_at,match_code").eq("token_hash", tokenHash).maybeSingle();
  if (result.error) throw new Error("تعذر الدخول الآن");
  if (!result.data) {
    await limit("member:" + member.id);
    const { error } = await db.from("desk_team_devices").upsert({ team_id: member.id, token_hash: tokenHash, label: (getRequestHeader("user-agent") ?? "جهاز جديد").slice(0, 180), match_code: randomBytes(4).toString("hex").toUpperCase() }, { onConflict: "token_hash", ignoreDuplicates: true });
    if (error) throw new Error("تعذر إرسال طلب الاعتماد");
    result = await db.from("desk_team_devices").select("id,team_id,status,expires_at,match_code").eq("token_hash", tokenHash).maybeSingle();
  }
  const device = result.data;
  if (!device || device.team_id !== member.id) throw new Error("هذا الجهاز مرتبط برقم آخر؛ تواصل مع المسؤول.");
  if (Date.parse(device.expires_at) <= Date.now()) throw new Error("انتهت صلاحية اعتماد الجهاز؛ تواصل مع المسؤول.");
  if (approvedTeamDevice(device, member.id)) {
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    await session.clear();
    await session.update({ mode: "user", teamId: member.id, deviceId: device.id, quoteIds: [] });
    return { status: "approved" as const, code: device.match_code };
  }
  return { status: device.status as "pending" | "rejected" | "revoked", code: device.match_code };
}