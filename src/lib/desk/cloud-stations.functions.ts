import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cloudEmail, cloudPhone } from "@/lib/desk/actes-cloud";

const System = z.object({ systemId: z.string().uuid() });
const Email = z
  .string()
  .max(254)
  .transform((value, ctx) => {
    const email = cloudEmail(value);
    if (!email) {
      ctx.addIssue({ code: "custom", message: "البريد الإلكتروني غير صحيح" });
      return z.NEVER;
    }
    return email;
  });
export const SHARE_LIMIT = 20;
export const REQUEST_LIMIT = 5;

/** Only a station's owner shares it; a temporary invitation link never does. */
async function ownedSystem(systemId: string) {
  const { cloudSystem } = await import("@/lib/desk/actes-cloud.server");
  const access = await cloudSystem(systemId);
  if (access.role !== "owner" || access.portal) throw new Error("المشاركة متاحة لمالك المحطة فقط");
  return access;
}

export const cloudShareList = createServerFn({ method: "POST" })
  .inputValidator((d) => System.parse(d))
  .handler(async ({ data }) => {
    const { db, email } = await ownedSystem(data.systemId);
    // The owner's own link is not a share, so the list shows only the other accounts.
    const { data: rows, error } = await db
      .from("cloud_station_access")
      .select("id,email,role,created_at")
      .eq("system_id", data.systemId)
      .neq("email", email ?? "")
      .order("created_at")
      .order("id")
      .limit(SHARE_LIMIT + 5);
    if (error) throw new Error("تعذر تحميل المشاركات");
    return rows ?? [];
  });

export const cloudShareAdd = createServerFn({ method: "POST" })
  .inputValidator((d) => System.extend({ email: Email }).parse(d))
  .handler(async ({ data }) => {
    const { db, email, phone } = await ownedSystem(data.systemId);
    if (data.email === email) throw new Error("هذه المحطة موجودة في حسابك بالفعل");
    // Emails are not confirmed, so a share never waits for whoever registers the address later.
    const { data: target, error: targetError } = await db
      .from("cloud_users")
      .select("password_hash")
      .eq("email", data.email)
      .maybeSingle();
    if (targetError) throw new Error("تعذر حفظ المشاركة");
    if (!target?.password_hash)
      throw new Error("لا يوجد حساب بهذا البريد؛ اطلب من صاحبه إنشاء حساب في ACTES Cloud أولاً");
    const { count, error: countError } = await db
      .from("cloud_station_access")
      .select("id", { count: "exact", head: true })
      .eq("system_id", data.systemId);
    if (countError) throw new Error("تعذر حفظ المشاركة");
    if ((count ?? 0) >= SHARE_LIMIT) throw new Error("بلغت الحد الأعلى لمشاركة هذه المحطة");
    // An address that already has access keeps its level; sharing never lowers or raises it.
    const { error } = await db.from("cloud_station_access").upsert(
      {
        system_id: data.systemId,
        email: data.email,
        role: "viewer",
        granted_by: email ?? `phone:${phone ?? ""}`,
      },
      { onConflict: "system_id,email", ignoreDuplicates: true },
    );
    if (error) throw new Error("تعذر حفظ المشاركة");
    return { ok: true };
  });

export const cloudShareRemove = createServerFn({ method: "POST" })
  .inputValidator((d) => System.extend({ accessId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { db } = await ownedSystem(data.systemId);
    // Owner links are set by the ACTES team and are removed only there.
    const { data: removed, error } = await db
      .from("cloud_station_access")
      .delete()
      .eq("id", data.accessId)
      .eq("system_id", data.systemId)
      .eq("role", "viewer")
      .select("id");
    if (error || !removed?.length) throw new Error("تعذر إلغاء المشاركة");
    return { ok: true };
  });

/** A request never links a station by itself: the ACTES team approves it first. */
export const cloudRequestStation = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        brand: z.enum(["solis", "deye", "huawei", "lipower", "sunsynk"]),
        stationId: z.string().trim().min(1, "اكتب رقم المحطة").max(60),
        serial: z.string().trim().max(60).default(""),
        name: z.string().trim().max(120).default(""),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { cloudIdentity } = await import("@/lib/desk/actes-cloud.server");
    const { userId, email } = await cloudIdentity();
    if (!userId || !email) throw new Error("أنشئ حساباً بالبريد الإلكتروني لإضافة محطة");
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const { data: pending, error } = await db
      .from("cloud_station_requests")
      .select("brand,station_id")
      .eq("user_id", userId)
      .eq("status", "pending")
      .limit(REQUEST_LIMIT + 1);
    if (error) throw new Error("تعذر إرسال الطلب");
    if (pending?.some((r) => r.brand === data.brand && r.station_id === data.stationId))
      throw new Error("أرسلت طلباً لهذه المحطة وهو بانتظار الاعتماد");
    if ((pending?.length ?? 0) >= REQUEST_LIMIT)
      throw new Error("لديك طلبات بانتظار الاعتماد؛ انتظر مراجعتها أولاً");
    const { error: saveError } = await db.from("cloud_station_requests").insert({
      user_id: userId,
      email,
      brand: data.brand,
      station_id: data.stationId,
      serial: data.serial,
      station_name: data.name,
    });
    if (saveError) throw new Error("تعذر إرسال الطلب");
    return { ok: true };
  });

export const cloudPhoneRequest = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().max(30) }).parse(d))
  .handler(async ({ data }) => {
    const { cloudIdentity } = await import("@/lib/desk/actes-cloud.server");
    const { userId } = await cloudIdentity();
    if (!userId) throw new Error("أنشئ حساباً بالبريد الإلكتروني أولاً");
    const phone = cloudPhone(data.phone);
    if (!phone) throw new Error("رقم الجوال غير صحيح");
    const { requestCloudVerification } = await import("@/lib/desk/cloud-verification.server");
    return requestCloudVerification(phone, true);
  });

/** The account's number is saved only from the code the server sent to it. */
export const cloudPhoneVerify = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().regex(/^\d{6}$/) }).parse(d))
  .handler(async ({ data }) => {
    const { cloudIdentity, verificationHash } = await import("@/lib/desk/actes-cloud.server");
    const { userId, session } = await cloudIdentity();
    const id = session.data.challengeId,
      secret = process.env["ACTES_CLOUD_SESSION_SECRET"];
    if (!userId || !id || !secret) throw new Error("اطلب رمز تحقق جديداً");
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const { data: phone, error } = await db.rpc("consume_cloud_verification", {
      p_id: id,
      p_hash: verificationHash(id, data.code, secret),
    });
    if (error || !phone) throw new Error("رمز غير صحيح أو انتهت صلاحيته");
    const { error: saveError } = await db
      .from("cloud_users")
      .update({ phone: phone.replace(/\D/g, "") })
      .eq("id", userId);
    if (saveError) throw new Error("تعذر حفظ رقم الجوال");
    return { ok: true };
  });

export const cloudPhoneRemove = createServerFn({ method: "POST" }).handler(async () => {
  const { cloudIdentity } = await import("@/lib/desk/actes-cloud.server");
  const { userId } = await cloudIdentity();
  if (!userId) throw new Error("غير مصرح");
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const { error } = await db.from("cloud_users").update({ phone: null }).eq("id", userId);
  if (error) throw new Error("تعذر حذف رقم الجوال");
  return { ok: true };
});
