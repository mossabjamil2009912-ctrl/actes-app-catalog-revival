import { setResponseHeader } from "@tanstack/react-start/server";
import { isPublisherUnlocked, publisherId } from "./publisher-security.server";
/** Every workspace call runs on the server after the shared-password session is verified; tables are closed to browsers. */
export async function authorizeWorkspace() {
  setResponseHeader("Cache-Control", "private, no-store");
  if (!(await isPublisherUnlocked())) throw new Error("سجّل الدخول أولًا.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const access = await supabaseAdmin.from("social_user_roles").select("role").eq("user_id", publisherId).eq("role", "admin").maybeSingle();
  if (access.error || !access.data) throw new Error("صلاحية فريق النشر غير مفعلة.");
  return { supabase: supabaseAdmin, userId: publisherId, sharedPublisher: false };
}
