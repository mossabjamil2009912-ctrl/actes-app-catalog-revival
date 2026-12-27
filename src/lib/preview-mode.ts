/**
 * True only while this project has no database at all. There is nothing to protect then, so the
 * entry code steps aside and a notice explains what is not connected. Connecting Lovable Cloud
 * sets these variables, which locks the entry code again without a code change.
 * Never use this for staff or administrator capability: those checks stay closed.
 */
export function withoutDatabase(): boolean {
  if (import.meta.env["VITE_SUPABASE_URL"]) return false;
  return !(typeof process !== "undefined" && process.env?.["SUPABASE_URL"]);
}
