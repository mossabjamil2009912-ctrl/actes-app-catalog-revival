import { apps, getAppId } from "./launcher-apps";
import { validOrder } from "./launcher-order";
import { withoutDatabase } from "./preview-mode";

const KEY = "launcher_order";

/** The saved order of the app list, one for every device; empty until someone moves an app. */
export async function readLauncherOrder(): Promise<string[]> {
  if (withoutDatabase()) return [];
  const { supabaseAdmin } = await import("@/lib/desk/db.server");
  const { data } = await supabaseAdmin.from("desk_app_settings").select("text_value").eq("key", KEY).maybeSingle();
  try {
    const parsed: unknown = JSON.parse(data?.text_value ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : [];
  } catch {
    return [];
  }
}

/** Saves a new order; the caller has already proven the entry code. */
export async function saveLauncherOrder(order: string[]): Promise<boolean> {
  if (withoutDatabase() || !validOrder(order, apps.map(getAppId))) return false;
  const { supabaseAdmin } = await import("@/lib/desk/db.server");
  const { error } = await supabaseAdmin
    .from("desk_app_settings")
    .upsert({ key: KEY, value: 0, text_value: JSON.stringify(order), updated_at: new Date().toISOString() });
  return !error;
}
