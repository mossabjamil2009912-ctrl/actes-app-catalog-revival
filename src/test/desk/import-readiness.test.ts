import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { importReadiness, type ReadinessFacts, type SetupRequirements } from "@/lib/desk/import-readiness";

const req = JSON.parse(readFileSync("setup/requirements.json", "utf8")) as SetupRequirements;
const now = Date.parse("2026-12-27T15:00:00Z");
const required = [
  ...Object.keys(req.secrets.entered_by_owner),
  ...Object.keys(req.secrets.generated_once),
  ...req.secrets.provided_by_platform,
];
const complete = (): ReadinessFacts => ({
  present: Object.fromEntries(required.map((name) => [name, true])),
  entryCodeValid: true,
  tables: [...req.database_tables],
  buckets: req.private_storage.map((name) => ({ name, public: false })),
  lastPollAt: new Date(now - 60_000).toISOString(),
  now,
});
const items = (facts: ReadinessFacts) => importReadiness(req, facts).groups.flatMap((g) => g.items);
const state = (facts: ReadinessFacts, label: string) => items(facts).find((i) => i.label === label)?.state;

describe("Import readiness", () => {
  it("is ready when every required secret, storage area, table and the schedule are in place", () => {
    const report = importReadiness(req, complete());
    expect(report).toMatchObject({ ready: true, missing: 0 });
  });

  it("does not fail for optional secrets or unconnected services", () => {
    expect(state(complete(), "FLOW_PIN")).toBe("optional");
    expect(state(complete(), "TELEGRAM_API_KEY")).toBe("optional");
  });

  it("names a missing required secret", () => {
    const facts = complete();
    facts.present["LIPOWER_PASSWORD"] = false;
    const report = importReadiness(req, facts);
    expect(report).toMatchObject({ ready: false, missing: 1 });
    expect(state(facts, "LIPOWER_PASSWORD")).toBe("missing");
  });

  it("rejects an entry code that is too short or equals the administrator password", () => {
    const facts = { ...complete(), entryCodeValid: false };
    expect(state(facts, "DESK_TEAM_PASSWORD")).toBe("missing");
  });

  it("fails for a missing storage area and for one that is public", () => {
    const gone = complete();
    gone.buckets = gone.buckets?.filter((b) => b.name !== "actes-media") ?? null;
    expect(state(gone, "actes-media")).toBe("missing");
    const open = complete();
    open.buckets = open.buckets?.map((b) => (b.name === "customer-documents" ? { ...b, public: true } : b)) ?? null;
    expect(state(open, "customer-documents")).toBe("missing");
  });

  it("names each missing table", () => {
    const facts = complete();
    facts.tables = facts.tables?.filter((t) => t !== "cloud_station_access") ?? null;
    expect(state(facts, "cloud_station_access")).toBe("missing");
    expect(importReadiness(req, facts).missing).toBe(2);
  });

  it("fails when the tables or storage areas cannot be read", () => {
    expect(importReadiness(req, { ...complete(), tables: null }).ready).toBe(false);
    expect(importReadiness(req, { ...complete(), buckets: null }).ready).toBe(false);
  });

  it("fails when station polling never ran or stopped more than ten minutes ago", () => {
    expect(importReadiness(req, { ...complete(), lastPollAt: null }).ready).toBe(false);
    const stale = { ...complete(), lastPollAt: new Date(now - 11 * 60_000).toISOString() };
    expect(importReadiness(req, stale).ready).toBe(false);
    const recent = { ...complete(), lastPollAt: new Date(now - 9 * 60_000).toISOString() };
    expect(importReadiness(req, recent).ready).toBe(true);
  });

  it("never carries a secret value", () => {
    const text = JSON.stringify(importReadiness(req, complete()));
    expect(text).not.toMatch(/sb_secret_|eyJ/);
  });
});
