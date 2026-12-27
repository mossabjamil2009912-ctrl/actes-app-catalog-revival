import { createHmac } from "node:crypto";
import { createClient, type User } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { supabaseAdmin as db } from "@/lib/desk/db.server";

/** Stateless sign-in client: it proves an email and password, and never keeps a browser session. */
export function cloudAuthClient() {
  const url = process.env["SUPABASE_URL"],
    key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  if (!url || !key) throw new Error("تعذر الدخول الآن");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}
/** Where an emailed link returns: this deployment, or the sign-in service's own default when it has no public address. */
export async function cloudLinkTarget(path: string): Promise<string | undefined> {
  const { publicAppOrigin } = await import("@/lib/desk/app-origin.server");
  try {
    return `${publicAppOrigin()}${path}`;
  } catch {
    return undefined;
  }
}
/** Shared limit for sign-in, sign-up and reset: 5 per email and 10 per browser in 15 minutes. */
export async function reserveCloudAttempt(subject: string, requester: string | undefined) {
  const secret = process.env["ACTES_CLOUD_SESSION_SECRET"];
  if (!secret) throw new Error("تعذر الدخول الآن");
  const digest = (s: string) => createHmac("sha256", secret).update(s).digest("hex");
  const { data: allowed, error } = await db.rpc("reserve_cloud_login", {
    p_phone: digest(`email:${subject}`),
    p_requester: digest(`requester:${requester ?? "none"}`),
  });
  if (error || !allowed) throw new Error("محاولات كثيرة، حاول بعد 15 دقيقة");
}
const text = (value: unknown, max: number) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";
/** Creates the Cloud profile on the first confirmed sign-in and returns its session version. */
export async function ensureCloudUser(user: User): Promise<number> {
  const email = user.email?.toLowerCase();
  if (!email || !user.email_confirmed_at) throw new Error("أكّد بريدك من الرابط المرسل إليه ثم سجّل الدخول");
  const { data: existing, error } = await db
    .from("cloud_users")
    .select("email,session_version")
    .eq("id", user.id)
    .maybeSingle();
  if (error) throw new Error("تعذر تحميل الحساب");
  if (existing) {
    if (existing.email !== email) {
      const { error: moved } = await db.from("cloud_users").update({ email }).eq("id", user.id);
      if (moved) throw new Error("تعذر تحميل الحساب");
    }
    return existing.session_version;
  }
  const meta = user.user_metadata ?? {};
  const fallback = email.split("@")[0] ?? "ACTES";
  const username = text(meta["cloud_username"], 50),
    display = text(meta["cloud_display_name"], 80);
  // An address re-registered under a new identity replaces the stale profile, never merges with it.
  await db.from("cloud_users").delete().eq("email", email);
  const { data: created, error: createError } = await db
    .from("cloud_users")
    .insert({
      id: user.id,
      email,
      username: username.length >= 2 ? username : fallback,
      display_name: display.length >= 2 ? display : fallback,
      account_type: meta["cloud_account_type"] === "installer" ? "installer" : "owner",
    })
    .select("session_version")
    .single();
  if (createError || !created) throw new Error("تعذر إنشاء الحساب");
  return created.session_version;
}
