import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { cloudEmail } from "@/lib/desk/actes-cloud";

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
// Longer passwords are cut silently by the sign-in service, so the limit is stated instead.
const NewPassword = z.string().min(8, "كلمة المرور 8 أحرف على الأقل").max(72);
const weak = (code: string | undefined) => code === "weak_password" || code === "pwned_password";

export const cloudEmailRegister = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        email: Email,
        password: NewPassword,
        username: z.string().trim().min(2).max(50),
        displayName: z.string().trim().min(2).max(80),
        accountType: z.enum(["owner", "installer"]),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { cloudAuthClient, reserveCloudAttempt, cloudLinkTarget } = await import(
      "@/lib/desk/cloud-email.server"
    );
    const session = await cloudSession();
    await reserveCloudAttempt(data.email, session.id);
    const confirmAt = await cloudLinkTarget("/cloud");
    const { error } = await cloudAuthClient().auth.signUp({
      email: data.email,
      password: data.password,
      options: {
        ...(confirmAt ? { emailRedirectTo: confirmAt } : {}),
        data: {
          cloud_username: data.username,
          cloud_display_name: data.displayName,
          cloud_account_type: data.accountType,
        },
      },
    });
    if (error) {
      console.error("cloud sign-up", error.code ?? error.status);
      throw new Error(
        weak(error.code)
          ? "كلمة المرور ضعيفة أو معروفة؛ اختر كلمة أقوى"
          : error.code === "over_email_send_rate_limit"
            ? "تعذر إرسال رسالة التأكيد الآن؛ حاول بعد قليل"
            : "تعذر إنشاء الحساب الآن؛ حاول لاحقاً",
      );
    }
    // The same answer whether or not the address is already registered.
    return { ok: true };
  });

export const cloudEmailLogin = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ email: Email, password: z.string().min(1).max(128) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { cloudAuthClient, reserveCloudAttempt, ensureCloudUser } = await import(
      "@/lib/desk/cloud-email.server"
    );
    const session = await cloudSession();
    await reserveCloudAttempt(data.email, session.id);
    const { data: signed, error } = await cloudAuthClient().auth.signInWithPassword({
      email: data.email,
      password: data.password,
    });
    if (error?.code === "email_not_confirmed")
      throw new Error("أكّد بريدك من الرابط المرسل إليه ثم سجّل الدخول");
    if (error || !signed.user) throw new Error("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    const version = await ensureCloudUser(signed.user);
    await session.clear();
    await session.update({
      userId: signed.user.id,
      userVersion: version,
      verifiedAt: new Date().toISOString(),
    });
    return { ok: true };
  });

export const cloudEmailReset = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ email: Email }).parse(d))
  .handler(async ({ data }) => {
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { cloudAuthClient, reserveCloudAttempt, cloudLinkTarget } = await import(
      "@/lib/desk/cloud-email.server"
    );
    const session = await cloudSession();
    await reserveCloudAttempt(data.email, session.id);
    const resetAt = await cloudLinkTarget("/cloud/reset");
    const { error } = await cloudAuthClient().auth.resetPasswordForEmail(
      data.email,
      resetAt ? { redirectTo: resetAt } : {},
    );
    if (error) console.error("cloud reset", error.code ?? error.status);
    // Never reveals whether the address has an account.
    return { ok: true };
  });

/** Sets a new password only for the holder of a link sent to the account's own email. */
export const cloudEmailNewPassword = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: z.string().min(20).max(4000).optional(),
        tokenHash: z.string().min(10).max(500).optional(),
        password: NewPassword,
      })
      .refine((v) => Boolean(v.token) !== Boolean(v.tokenHash), "رابط غير صالح")
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
    const { cloudAuthClient, reserveCloudAttempt } = await import("@/lib/desk/cloud-email.server");
    const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
    const session = await cloudSession();
    await reserveCloudAttempt(`reset:${session.id ?? "none"}`, session.id);
    const expired = "انتهت صلاحية الرابط أو استُخدم من قبل؛ اطلب رابطاً جديداً";
    let userId: string | undefined;
    if (data.tokenHash) {
      const { data: verified, error } = await cloudAuthClient().auth.verifyOtp({
        token_hash: data.tokenHash,
        type: "recovery",
      });
      if (!error) userId = verified.user?.id;
    } else if (data.token) {
      const { data: found, error } = await db.auth.getUser(data.token);
      if (!error) userId = found.user?.id;
    }
    if (!userId) throw new Error(expired);
    const { error } = await db.auth.admin.updateUserById(userId, { password: data.password });
    if (error) {
      console.error("cloud new password", error.code ?? error.status);
      throw new Error(
        weak(error.code)
          ? "كلمة المرور ضعيفة أو معروفة؛ اختر كلمة أقوى"
          : "تعذر حفظ كلمة المرور؛ اطلب رابطاً جديداً",
      );
    }
    // Every browser signed in with the old password is signed out.
    const { data: user } = await db
      .from("cloud_users")
      .select("session_version")
      .eq("id", userId)
      .maybeSingle();
    if (user)
      await db
        .from("cloud_users")
        .update({ session_version: user.session_version + 1 })
        .eq("id", userId);
    await session.clear();
    return { ok: true };
  });
