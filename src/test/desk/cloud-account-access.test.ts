import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  session: {} as Record<string, unknown>,
  tables: {} as Record<string, Record<string, unknown>[]>,
  writes: [] as { table: string; kind: string; row?: unknown }[],
}));
vi.mock("@tanstack/react-start/server", () => ({
  setResponseHeader: vi.fn(),
  useSession: async () => ({ id: "browser", data: m.session, update: vi.fn(), clear: vi.fn() }),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    handler: (handler: () => unknown) => handler,
    inputValidator: (validate: (d: unknown) => unknown) => ({
      handler: (handler: (a: { data: unknown }) => unknown) => (a: { data: unknown }) =>
        handler({ data: validate(a.data) }),
    }),
  }),
}));
vi.mock("@/lib/desk/db.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      let rows: Row[] = m.tables[table] ?? [];
      const api = {
        select: () => api,
        order: () => api,
        eq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] === value);
          return api;
        },
        neq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] !== value);
          return api;
        },
        limit: async () => ({ data: rows, error: null, count: rows.length }),
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        then: (done: (r: { data: Row[]; error: null; count: number }) => unknown) =>
          done({ data: rows, error: null, count: rows.length }),
        insert: async (row: unknown) => {
          m.writes.push({ table, kind: "insert", row });
          return { error: null };
        },
        upsert: async (row: unknown) => {
          m.writes.push({ table, kind: "upsert", row });
          return { error: null };
        },
      };
      return api;
    },
  },
}));
import { cloudSystem } from "@/lib/desk/actes-cloud.server";
import { cloudRequestStation, cloudShareAdd } from "@/lib/desk/cloud-stations.functions";

const STATION = "667af24a-6de6-4916-88fc-b1447798adec";
const USER = "7788041b-b0e9-4cd7-beb1-ab35019a5abc";
const now = new Date().toISOString();
const account = (phone: string | null = null) => ({
  id: USER,
  email: "owner@example.com",
  phone,
  session_version: 3,
});
beforeEach(() => {
  vi.stubEnv("ACTES_CLOUD_SESSION_SECRET", "test-only");
  m.session = {};
  m.writes = [];
  m.tables = {
    monitored_systems: [{ id: STATION, customer_phone: "967771111111", station_id: "S1" }],
    cloud_users: [account()],
    cloud_station_access: [],
    cloud_station_requests: [],
  };
});

describe("ACTES Cloud station access", () => {
  it("opens a station for the verified phone it is linked to, as its owner", async () => {
    m.session = { phone: "967771111111", verifiedAt: now };
    const access = await cloudSystem(STATION);
    expect(access.role).toBe("owner");
    expect(access.viaAccount).toBe(false);
  });
  it("shows a station to an account only when its email is linked or shared", async () => {
    m.session = { userId: USER, userVersion: 3, verifiedAt: now };
    await expect(cloudSystem(STATION)).rejects.toThrow("غير مرتبطة بحسابك");
    m.tables["cloud_station_access"] = [
      { system_id: STATION, email: "owner@example.com", role: "viewer" },
    ];
    const access = await cloudSystem(STATION);
    expect(access.role).toBe("viewer");
    expect(access.viaAccount).toBe(true);
  });
  it("does not show a station linked to another account's email", async () => {
    m.session = { userId: USER, userVersion: 3, verifiedAt: now };
    m.tables["cloud_station_access"] = [
      { system_id: STATION, email: "someone-else@example.com", role: "owner" },
    ];
    await expect(cloudSystem(STATION)).rejects.toThrow("غير مرتبطة بحسابك");
  });
  it("uses only the account's SMS-verified phone, never a phone carried in the session", async () => {
    m.session = { userId: USER, userVersion: 3, verifiedAt: now, phone: "967771111111" };
    await expect(cloudSystem(STATION)).rejects.toThrow("غير مرتبطة بحسابك");
    m.tables["cloud_users"] = [account("967771111111")];
    expect((await cloudSystem(STATION)).role).toBe("owner");
  });
  it("signs the account out everywhere after its password changes", async () => {
    m.session = { userId: USER, userVersion: 2, verifiedAt: now };
    await expect(cloudSystem(STATION)).rejects.toThrow("انتهت جلسة الحساب");
  });
  it("lets only the owner share a station, and never through a temporary invitation", async () => {
    m.session = { userId: USER, userVersion: 3, verifiedAt: now };
    m.tables["cloud_station_access"] = [
      { system_id: STATION, email: "owner@example.com", role: "viewer" },
    ];
    await expect(
      cloudShareAdd({ data: { systemId: STATION, email: "friend@example.com" } }),
    ).rejects.toThrow("لمالك المحطة فقط");
    expect(m.writes).toEqual([]);
    m.tables["cloud_station_access"] = [
      { system_id: STATION, email: "owner@example.com", role: "owner" },
    ];
    // Emails are not confirmed, so a share is refused until that address has an account.
    await expect(
      cloudShareAdd({ data: { systemId: STATION, email: "friend@example.com" } }),
    ).rejects.toThrow("لا يوجد حساب بهذا البريد");
    expect(m.writes).toEqual([]);
    m.tables["cloud_users"] = [
      account(),
      { id: "friend", email: "friend@example.com", password_hash: "set", session_version: 1 },
    ];
    await cloudShareAdd({ data: { systemId: STATION, email: " Friend@Example.com " } });
    expect(m.writes).toEqual([
      {
        table: "cloud_station_access",
        kind: "upsert",
        row: {
          system_id: STATION,
          email: "friend@example.com",
          role: "viewer",
          granted_by: "owner@example.com",
        },
      },
    ]);
  });
  it("sends a station request for approval instead of linking it, and only from an email account", async () => {
    m.session = { phone: "967771111111", verifiedAt: now };
    const input = { brand: "solis" as const, stationId: "S1", serial: "", name: "" };
    await expect(cloudRequestStation({ data: input })).rejects.toThrow("أنشئ حساباً");
    m.session = { userId: USER, userVersion: 3, verifiedAt: now };
    await cloudRequestStation({ data: input });
    expect(m.writes).toHaveLength(1);
    expect(m.writes[0]?.table).toBe("cloud_station_requests");
    await expect(cloudSystem(STATION)).rejects.toThrow("غير مرتبطة بحسابك");
  });
});
