import { supabaseAdmin as db } from "@/lib/desk/db.server";
import { cloudProfileFor, type CloudSignedInUser } from "@/lib/desk/cloud-email";

/**
 * Creates the Cloud profile on the first sign-in and returns its session version.
 * The email is trusted because every sign-in method proves it; password sign-up does so
 * only while email verification stays required in the sign-in settings.
 */
export async function ensureCloudUser(user: CloudSignedInUser): Promise<number> {
  const profile = cloudProfileFor(user);
  if (!profile) throw new Error("هذا الحساب بلا بريد إلكتروني؛ سجّل الدخول ببريدك");
  const { data: existing, error } = await db
    .from("cloud_users")
    .select("email,session_version")
    .eq("id", profile.id)
    .maybeSingle();
  if (error) throw new Error("تعذر تحميل الحساب");
  if (existing) {
    if (existing.email !== profile.email) {
      const { error: moved } = await db
        .from("cloud_users")
        .update({ email: profile.email })
        .eq("id", profile.id);
      if (moved) throw new Error("تعذر تحميل الحساب");
    }
    return existing.session_version;
  }
  // An address re-registered under a new identity replaces the stale profile, never merges with it.
  await db.from("cloud_users").delete().eq("email", profile.email);
  const { data: created, error: createError } = await db
    .from("cloud_users")
    .insert(profile)
    .select("session_version")
    .single();
  if (createError || !created) throw new Error("تعذر إنشاء الحساب الآن؛ حاول لاحقاً");
  return created.session_version;
}
