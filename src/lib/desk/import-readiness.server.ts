import { createHash, timingSafeEqual } from "node:crypto";
import requirements from "../../../setup/requirements.json";
import { importReadiness, type ReadinessReport, type SetupRequirements } from "@/lib/desk/import-readiness";

const req: SetupRequirements = requirements;
const digest = (value: string) => createHash("sha256").update(value).digest();

/** Table names the Data API exposes: one schema request, or one tiny request per table when that is refused. */
async function existingTables(wanted: string[]): Promise<string[] | null> {
  const url = process.env["SUPABASE_URL"],
    key = process.env["SUPABASE_SERVICE_ROLE_KEY"];
  if (!url || !key) return null;
  const headers: Record<string, string> = { apikey: key };
  if (!key.startsWith("sb_")) headers["Authorization"] = `Bearer ${key}`;
  try {
    const res = await fetch(`${url}/rest/v1/`, { headers });
    const doc = res.ok ? ((await res.json()) as { definitions?: Record<string, unknown> }) : null;
    if (doc?.definitions) return Object.keys(doc.definitions);
    const found: string[] = [];
    for (let i = 0; i < wanted.length; i += 10)
      await Promise.all(
        wanted.slice(i, i + 10).map(async (table) => {
          const r = await fetch(`${url}/rest/v1/${table}?select=*&limit=1`, { method: "HEAD", headers });
          if (r.ok) found.push(table);
        }),
      );
    return found;
  } catch {
    return null;
  }
}

/** Reads names and states only; no secret value leaves this function. */
export async function readImportReadiness(): Promise<ReadinessReport> {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const env = process.env;
  const { secrets } = req;
  const names = [
    ...Object.keys(secrets.entered_by_owner),
    ...Object.keys(secrets.generated_once),
    ...Object.keys(secrets.optional),
    ...Object.keys(secrets.from_connections),
    ...secrets.provided_by_platform,
  ];
  const present = Object.fromEntries(names.map((name) => [name, Boolean(env[name])]));
  const code = env["DESK_TEAM_PASSWORD"] ?? "",
    adminPassword = env["DASHBOARD_PASSWORD"] ?? "";
  const entryCodeValid = code.length >= 12 && !timingSafeEqual(digest(code), digest(adminPassword));

  const [tables, buckets, poll] = await Promise.all([
    existingTables(req.database_tables),
    db.storage.listBuckets().then(
      ({ data, error }) => (error || !data ? null : data.map((b) => ({ name: b.name, public: b.public }))),
      () => null,
    ),
    db
      .from("monitored_systems")
      .select("polled_at")
      .not("polled_at", "is", null)
      .order("polled_at", { ascending: false })
      .limit(1)
      .then(
        ({ data }) => data?.[0]?.polled_at ?? null,
        () => null,
      ),
  ]);
  return importReadiness(req, { present, entryCodeValid, tables, buckets, lastPollAt: poll, now: Date.now() });
}
