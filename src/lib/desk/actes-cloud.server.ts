import { createHmac } from "node:crypto";
import { setResponseHeader, useSession } from "@tanstack/react-start/server";
import { storedPhone } from "@/lib/desk/support-channel";

export async function cloudSession() {
  setResponseHeader("Cache-Control", "no-store");
  const password = process.env["ACTES_CLOUD_SESSION_SECRET"];
  if (!password) throw new Error("تعذر الدخول الآن");
  return useSession<{
    accountVersion?: number;
    phone?: string;
    verifiedAt?: string;
    challengeId?: string;
    portalToken?: string;
    portalSystemId?: string;
    /** Email account: the id and version come only from a password that matched its stored hash. */
    userId?: string;
    userVersion?: number;
  }>({
    name: "actes-cloud-session",
    password,
    maxAge: 7 * 86400,
    cookie: { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" },
  });
}
export function verificationHash(id: string, code: string, secret: string) {
  return createHmac("sha256", secret).update(`cloud:${id}:${code}`).digest("hex");
}
/** Who is signed in: a verified phone, an email account, or both. */
export async function cloudIdentity() {
  const session = await cloudSession();
  const d = session.data;
  if (!d.verifiedAt || (!d.phone && !d.userId)) throw new Error("سجّل الدخول أولاً");
  let phone = d.phone ?? null,
    email: string | null = null;
  if (d.userId) {
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const { data: user, error } = await db
      .from("cloud_users")
      .select("email,phone,session_version")
      .eq("id", d.userId)
      .maybeSingle();
    if (error || !user || user.session_version !== d.userVersion)
      throw new Error("انتهت جلسة الحساب؛ سجل الدخول مجدداً");
    // The account's phone is only ever the one it verified by SMS, never a typed value.
    phone = user.phone;
    email = user.email;
  } else if (d.accountVersion != null) {
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const { data: account, error } = await db
      .from("cloud_accounts")
      .select("session_version")
      .eq("phone", d.phone!)
      .maybeSingle();
    if (error || account?.session_version !== d.accountVersion)
      throw new Error("انتهت جلسة الحساب؛ سجل الدخول مجدداً");
  }
  if (d.portalToken) {
    const { authorizedPortal } = await import("@/lib/desk/station-portal.server");
    const { system } = await authorizedPortal(d.portalToken);
    if (d.userId || system.customer_phone !== d.phone || system.id !== d.portalSystemId)
      throw new Error("غير مصرح");
  }
  return { session, phone: phone ? storedPhone(phone) : null, email, userId: d.userId ?? null };
}
export type CloudRole = "owner" | "viewer";
/** A station opens for the phone it is linked to, or for an account email it is linked or shared with. */
export async function cloudSystem(id: string) {
  const { session, phone, email, userId } = await cloudIdentity();
  if (session.data.portalSystemId && session.data.portalSystemId !== id)
    throw new Error("غير مصرح");
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const { data: system, error } = await db
    .from("monitored_systems")
    .select(
      "id,customer_name,customer_phone,station_id,brand,expected_daily_kwh,tariff_per_kwh,active",
    )
    .eq("id", id)
    .maybeSingle();
  if (error || !system) throw new Error("المحطة غير مرتبطة بحسابك الآن");
  let role: CloudRole | null = phone && system.customer_phone === phone ? "owner" : null;
  let viaAccount = false;
  if (!role && email) {
    const { data: access, error: accessError } = await db
      .from("cloud_station_access")
      .select("role")
      .eq("system_id", id)
      .eq("email", email)
      .maybeSingle();
    if (!accessError && access) {
      role = access.role === "owner" ? "owner" : "viewer";
      viaAccount = true;
    }
  }
  if (!role) throw new Error("المحطة غير مرتبطة بحسابك الآن");
  return { db, system, phone, email, userId, role, viaAccount, portal: Boolean(session.data.portalToken) };
}
