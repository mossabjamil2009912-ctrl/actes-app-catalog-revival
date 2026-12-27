import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const loginTeamDevice = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().trim().min(7).max(40) }).parse(d))
  .handler(async ({ data }) => {
    void data;
    throw new Error("استخدم رقم الهاتف وكلمة مرور الفريق؛ لم يعد اعتماد الأجهزة مستخدمًا.");
  });

export const listTeamDevices = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { requireDeviceAdmin } = await import("./team-device.server");
    await requireDeviceAdmin(data.pw);
    const { supabaseAdmin: db } = await import("./db.server");
    const { data: rows, error } = await db.from("desk_team_devices").select("id,team_id,label,match_code,status,created_at,expires_at,user_team(name,phone,active)").order("created_at", { ascending: false }).limit(200);
    if (error) throw new Error("تعذر تحميل الأجهزة");
    return rows ?? [];
  });

export const decideTeamDevice = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string().max(200), id: z.string().uuid(), status: z.enum(["approved", "rejected", "revoked"]) }).parse(d))
  .handler(async ({ data }) => {
    const { requireDeviceAdmin } = await import("./team-device.server");
    await requireDeviceAdmin(data.pw);
    const { supabaseAdmin: db } = await import("./db.server");
    const { error } = await db.from("desk_team_devices").update({ status: data.status, decided_at: new Date().toISOString(), ...(data.status === "approved" ? { expires_at: new Date(Date.now() + 180 * 86400000).toISOString() } : {}) }).eq("id", data.id);
    if (error) throw new Error("تعذر تحديث اعتماد الجهاز");
    return { ok: true };
  });