import { createHash, timingSafeEqual } from "node:crypto";
import { useSession as getEncryptedSession } from "@tanstack/react-start/server";
// One shared password opens the whole workspace (owner choice), so the shared identity holds the admin role.
export const publisherId = "00000000-0000-4000-8000-00000000ad31";
export function passwordMatches(input: string, expected: string) {
  return timingSafeEqual(createHash("sha256").update(input).digest(), createHash("sha256").update(expected).digest());
}
export async function publisherSession() {
  const password = process.env["ACTES_PUBLISHER_SESSION_SECRET"];
  if (!password) throw new Error("دخول فريق النشر غير مهيأ بعد.");
  return getEncryptedSession<{ unlocked?: boolean; credentialVersion?: string }>({
    password, name: "actes-publisher", maxAge: 60 * 60 * 24 * 400,
    cookie: { httpOnly: true, secure: true, sameSite: "none", path: "/" },
  });
}
function credentialVersion() {
  const password = process.env["ACTES_PUBLISHER_PASSWORD"];
  const key = process.env["ACTES_PUBLISHER_SESSION_SECRET"];
  if (!password || !key) return null;
  return createHash("sha256").update(key).update(password).digest("hex");
}
export async function isPublisherUnlocked() {
  // The app entry code opens the social workspace as well.
  if (await (await import("@/lib/app-gate.server")).appUnlocked().catch(() => false)) return true;
  if (!process.env["ACTES_PUBLISHER_SESSION_SECRET"]) return false;
  const session = await publisherSession();
  const version = credentialVersion();
  const unlocked = Boolean(version && session.data.unlocked && session.data.credentialVersion === version);
  if (unlocked) await session.update({ ...session.data });
  return unlocked;
}
export async function unlockPublisher(password: string) {
  const expected = process.env["ACTES_PUBLISHER_PASSWORD"];
  if (!expected) return { ok: false, message: "دخول فريق النشر غير مهيأ بعد." };
  const { getRequestHeader } = await import("@tanstack/react-start/server");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // Only Cloudflare's overwritten caller header is trusted. Local/unknown callers share a limit.
  const caller = getRequestHeader("cf-connecting-ip") ?? "unknown";
  const key = createHash("sha256").update(caller).digest("hex");
  const limit = await supabaseAdmin.rpc("consume_social_login_attempt", { _key: key });
  if (limit.error || !limit.data) return { ok: false, message: "محاولات كثيرة؛ حاول بعد 15 دقيقة." };
  if (!passwordMatches(password, expected)) return { ok: false, message: "كلمة السر غير صحيحة." };
  const role = await supabaseAdmin.from("social_user_roles").select("role").eq("user_id", publisherId).eq("role", "admin").maybeSingle();
  if (role.error || !role.data) return { ok: false, message: "صلاحية فريق النشر غير مفعلة." };
  const session = await publisherSession();
  const version = credentialVersion();
  if (!version) return { ok: false, message: "دخول فريق النشر غير مهيأ بعد." };
  await session.update({ unlocked: true, credentialVersion: version });
  return { ok: true, message: "" };
}
