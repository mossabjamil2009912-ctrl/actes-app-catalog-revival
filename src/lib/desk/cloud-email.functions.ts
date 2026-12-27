import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cloudEmail } from "@/lib/desk/actes-cloud";
import { CLOUD_PASSWORD_MAX, CLOUD_PASSWORD_MIN, cloudProfileFor } from "@/lib/desk/cloud-email";

const WRONG = "البريد الإلكتروني أو كلمة المرور غير صحيحة";
const EMPTY_HASH = `pbkdf2:${"0".repeat(32)}:${"0".repeat(64)}`;

/** Email and password typed in the app; the session opens only after the stored hash matches. */
export const cloudEmailLogin = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({ email: z.string().max(254), password: z.string().min(1).max(CLOUD_PASSWORD_MAX) })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const email = cloudEmail(data.email);
    if (!email) throw new Error(WRONG);
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { takeCloudLoginAttempt, clearCloudLoginAttempts } = await import(
      "@/lib/desk/cloud-email.server"
    );
    const { verifyCloudPassword } = await import("@/lib/desk/cloud-password.server");
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const session = await cloudSession();
    const attempt = await takeCloudLoginAttempt(email);
    if (!attempt.allowed) throw new Error("محاولات كثيرة، حاول بعد 15 دقيقة");
    const { data: user, error } = await db
      .from("cloud_users")
      .select("id,password_hash,session_version")
      .eq("email", email)
      .maybeSingle();
    // A missing account is checked against an empty hash, so both failures take the same time and message.
    const valid = await verifyCloudPassword(data.password, user?.password_hash ?? EMPTY_HASH);
    if (error || !user?.password_hash || !valid) throw new Error(WRONG);
    await clearCloudLoginAttempts(attempt.keys);
    await session.clear();
    await session.update({
      userId: user.id,
      userVersion: user.session_version,
      verifiedAt: new Date().toISOString(),
    });
    return { ok: true };
  });

/** Creates the account in the database and signs it in; the email is a name, not a proven address. */
export const cloudEmailRegister = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        name: z.string().trim().min(2, "اكتب اسمك").max(80),
        email: z.string().max(254),
        password: z
          .string()
          .min(CLOUD_PASSWORD_MIN, "كلمة المرور 8 أحرف على الأقل")
          .max(CLOUD_PASSWORD_MAX),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const profile = cloudProfileFor(data);
    if (!profile) throw new Error("البريد الإلكتروني غير صحيح");
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { takeCloudSignupAttempt } = await import("@/lib/desk/cloud-email.server");
    const { hashCloudPassword } = await import("@/lib/desk/cloud-password.server");
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const session = await cloudSession();
    if (!(await takeCloudSignupAttempt()))
      throw new Error("محاولات كثيرة لإنشاء الحسابات؛ حاول لاحقاً");
    const taken = "هذا البريد مسجل من قبل؛ سجّل الدخول";
    const { data: existing, error } = await db
      .from("cloud_users")
      .select("id,password_hash,session_version")
      .eq("email", profile.email)
      .maybeSingle();
    if (error) throw new Error("تعذر إنشاء الحساب الآن؛ حاول لاحقاً");
    if (existing?.password_hash) throw new Error(taken);
    const password_hash = await hashCloudPassword(data.password);
    // A profile left by the earlier sign-in has no password; it gets one here and its old sessions end.
    const saved = existing
      ? await db
          .from("cloud_users")
          .update({
            password_hash,
            username: profile.username,
            display_name: profile.display_name,
            session_version: existing.session_version + 1,
          })
          .eq("id", existing.id)
          .is("password_hash", null)
          .select("id,session_version")
          .maybeSingle()
      : await db
          .from("cloud_users")
          .insert({ ...profile, password_hash })
          .select("id,session_version")
          .maybeSingle();
    if (saved.error?.code === "23505" || (!saved.error && !saved.data)) throw new Error(taken);
    if (saved.error || !saved.data) throw new Error("تعذر إنشاء الحساب الآن؛ حاول لاحقاً");
    await session.clear();
    await session.update({
      userId: saved.data.id,
      userVersion: saved.data.session_version,
      verifiedAt: new Date().toISOString(),
    });
    return { ok: true };
  });
