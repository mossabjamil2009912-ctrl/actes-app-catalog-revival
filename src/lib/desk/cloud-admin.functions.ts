import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cloudEmail } from "@/lib/desk/actes-cloud";

const Pw = z.string().max(200);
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
async function admin(pw: string) {
  if (!(await (await import("@/lib/app-gate.server")).staffAccess(pw)))
    throw new Error("كلمة المرور غير صحيحة");
  const { supabaseAdmin } = await import("@/lib/desk/db.server");
  return supabaseAdmin;
}

/** Staff: the ACTES Cloud accounts that can open one station. */
export const adminCloudAccessList = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw, systemId: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin(data.pw);
    const { data: rows, error } = await db
      .from("cloud_station_access")
      .select("id,email,role,granted_by,created_at")
      .eq("system_id", data.systemId)
      .order("created_at")
      .order("id")
      .limit(100);
    if (error) throw new Error("تعذر تحميل الحسابات المرتبطة");
    return rows ?? [];
  });

/** The station appears in the existing account that has this email. */
export const adminCloudLink = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        pw: Pw,
        systemId: z.string().uuid(),
        email: Email,
        role: z.enum(["owner", "viewer"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const db = await admin(data.pw);
    // Emails are not confirmed, so a link never waits for whoever registers the address later.
    const { data: target, error: targetError } = await db
      .from("cloud_users")
      .select("password_hash")
      .eq("email", data.email)
      .maybeSingle();
    if (targetError) throw new Error("تعذر ربط الحساب");
    if (!target?.password_hash)
      throw new Error("لا يوجد حساب بهذا البريد؛ اطلب من العميل إنشاء حساب في ACTES Cloud أولاً");
    const { error } = await db.from("cloud_station_access").upsert(
      { system_id: data.systemId, email: data.email, role: data.role, granted_by: "admin" },
      { onConflict: "system_id,email" },
    );
    if (error) throw new Error("تعذر ربط الحساب");
    return { ok: true };
  });

export const adminCloudUnlink = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw, id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin(data.pw);
    const { error } = await db.from("cloud_station_access").delete().eq("id", data.id);
    if (error) throw new Error("تعذر إلغاء الربط");
    return { ok: true };
  });

export const adminCloudRequests = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: Pw }).parse(d))
  .handler(async ({ data }) => {
    const db = await admin(data.pw);
    const { data: rows, error } = await db
      .from("cloud_station_requests")
      .select("id,email,brand,station_id,serial,station_name,created_at")
      .eq("status", "pending")
      .order("created_at")
      .order("id")
      .limit(100);
    if (error) throw new Error("تعذر تحميل طلبات المحطات");
    return rows ?? [];
  });

/** Approval links the requester as owner; a station the team has not added yet is created first. */
export const adminCloudDecide = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ pw: Pw, id: z.string().uuid(), approve: z.boolean() }).parse(d),
  )
  .handler(async ({ data }) => {
    const db = await admin(data.pw);
    const { data: request, error } = await db
      .from("cloud_station_requests")
      .select("id,user_id,email,brand,station_id,serial,station_name")
      .eq("id", data.id)
      .eq("status", "pending")
      .maybeSingle();
    if (error || !request) throw new Error("الطلب غير موجود أو تمت مراجعته");
    const decided_at = new Date().toISOString();
    if (!data.approve) {
      const { error: rejectError } = await db
        .from("cloud_station_requests")
        .update({ status: "rejected", decided_at })
        .eq("id", request.id);
      if (rejectError) throw new Error("تعذر حفظ القرار");
      return { ok: true };
    }
    const { data: found, error: findError } = await db
      .from("monitored_systems")
      .select("id")
      .eq("brand", request.brand)
      .eq("station_id", request.station_id)
      .maybeSingle();
    if (findError) throw new Error("تعذر اعتماد الطلب");
    let systemId = found?.id;
    if (!systemId) {
      const { data: user } = await db
        .from("cloud_users")
        .select("phone")
        .eq("id", request.user_id)
        .maybeSingle();
      const { data: created, error: createError } = await db
        .from("monitored_systems")
        .insert({
          customer_phone: user?.phone ?? "",
          customer_name: request.station_name,
          brand: request.brand,
          station_id: request.station_id,
          serial: request.serial,
          expected_daily_kwh: null,
          tariff_per_kwh: 0,
          active: true,
          sms_alerts: false,
          weekly_report: false,
        })
        .select("id")
        .single();
      if (createError || !created) throw new Error("تعذر إنشاء المحطة");
      systemId = created.id;
    }
    const { error: linkError } = await db.from("cloud_station_access").upsert(
      { system_id: systemId, email: request.email, role: "owner", granted_by: "admin" },
      { onConflict: "system_id,email" },
    );
    if (linkError) throw new Error("تعذر ربط الحساب");
    const { error: doneError } = await db
      .from("cloud_station_requests")
      .update({ status: "approved", decided_at, system_id: systemId })
      .eq("id", request.id);
    if (doneError) throw new Error("تعذر حفظ القرار");
    return { ok: true };
  });
