const BUCKET = "catalogs";

// Falls back to the public client on external hosts that lack the service key (reads only).
export async function admin() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}

export async function checkCode(code: string) {
  const expected = process.env["CATALOG_ADMIN_CODE"];
  if (expected && code && code === expected) return;
  // A browser that entered the app entry code manages catalogs without a second code.
  const { GATE_PW } = await import("@/lib/app-gate");
  const { appUnlocked } = await import("@/lib/app-gate.server");
  if (!(code === GATE_PW && (await appUnlocked()))) throw new Error("رمز الإدارة غير صحيح أو لم يتم إعداده");
}

