import { beforeEach, describe, expect, it, vi } from "vitest";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  tables: {} as Record<string, Record<string, unknown>[]>,
  writes: [] as { table: string; kind: string; row?: unknown }[],
  reads: 0,
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (validate: (d: unknown) => unknown) => ({
      handler: (handler: (a: { data: unknown }) => unknown) => (a: { data: unknown }) =>
        handler({ data: validate(a.data) }),
    }),
  }),
}));
vi.mock("@/lib/app-gate.server", () => ({ staffAccess: async (pw: string) => pw === "staff" }));
vi.mock("@/lib/desk/customer-link.server", () => ({
  validCustomerSettingsPassword: (pw: string) => pw === "staff",
}));
vi.mock("@/lib/desk/db.server", () => ({
  supabaseAdmin: {
    from: (table: string) => {
      m.reads++;
      let rows: Row[] = m.tables[table] ?? [];
      const result = () => ({ data: rows, error: null });
      const api = {
        select: () => api,
        order: () => api,
        eq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] === value);
          return api;
        },
        maybeSingle: async () => ({ data: rows[0] ?? null, error: null }),
        single: async () => ({ data: { id: "created-station" }, error: null }),
        then: (done: (r: { data: Row[]; error: null }) => unknown) => done(result()),
        insert: (row: unknown) => {
          m.writes.push({ table, kind: "insert", row });
          return api;
        },
        update: (row: unknown) => {
          m.writes.push({ table, kind: "update", row });
          return api;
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
import { adminCloudDecide, adminCloudLink } from "@/lib/desk/cloud-admin.functions";

const REQUEST = "7788041b-b0e9-4cd7-beb1-ab35019a5abc";
const STATION = "667af24a-6de6-4916-88fc-b1447798adec";
beforeEach(() => {
  m.writes = [];
  m.reads = 0;
  m.tables = {
    cloud_station_requests: [
      {
        id: REQUEST,
        user_id: "user-1",
        email: "owner@example.com",
        brand: "solis",
        station_id: "S1",
        serial: "",
        station_name: "محطة",
        status: "pending",
      },
    ],
    monitored_systems: [{ id: STATION, brand: "solis", station_id: "S1" }],
    cloud_users: [{ id: "user-1", phone: null }],
  };
});

describe("ACTES Cloud station requests and account links (staff)", () => {
  it("refuses linking and deciding without the administration password", async () => {
    await expect(
      adminCloudLink({ data: { pw: "guess", systemId: STATION, email: "a@b.co", role: "owner" } }),
    ).rejects.toThrow("كلمة المرور غير صحيحة");
    await expect(
      adminCloudDecide({ data: { pw: "guess", id: REQUEST, approve: true } }),
    ).rejects.toThrow("كلمة المرور غير صحيحة");
    expect(m.reads).toBe(0);
  });
  it("links a station only to an email that already has an account", async () => {
    await expect(
      adminCloudLink({
        data: { pw: "staff", systemId: STATION, email: "customer@example.com", role: "viewer" },
      }),
    ).rejects.toThrow("لا يوجد حساب بهذا البريد");
    expect(m.writes).toEqual([]);
    m.tables["cloud_users"]?.push({ id: "user-2", email: "customer@example.com", password_hash: "set" });
    await adminCloudLink({
      data: { pw: "staff", systemId: STATION, email: " Customer@Example.com", role: "viewer" },
    });
    expect(m.writes).toEqual([
      {
        table: "cloud_station_access",
        kind: "upsert",
        row: { system_id: STATION, email: "customer@example.com", role: "viewer", granted_by: "admin" },
      },
    ]);
  });
  it("approving a request for a station already monitored links the requester as owner without creating a station", async () => {
    await adminCloudDecide({ data: { pw: "staff", id: REQUEST, approve: true } });
    expect(m.writes.filter((w) => w.table === "monitored_systems")).toEqual([]);
    expect(m.writes[0]).toEqual({
      table: "cloud_station_access",
      kind: "upsert",
      row: { system_id: STATION, email: "owner@example.com", role: "owner", granted_by: "admin" },
    });
    expect(m.writes[1]?.row).toMatchObject({ status: "approved", system_id: STATION });
  });
  it("approving a request for a new station creates it first", async () => {
    m.tables["monitored_systems"] = [];
    await adminCloudDecide({ data: { pw: "staff", id: REQUEST, approve: true } });
    expect(m.writes[0]).toMatchObject({ table: "monitored_systems", kind: "insert" });
    expect(m.writes[1]?.row).toMatchObject({ system_id: "created-station", role: "owner" });
  });
  it("rejecting a request links nothing", async () => {
    await adminCloudDecide({ data: { pw: "staff", id: REQUEST, approve: false } });
    expect(m.writes).toHaveLength(1);
    expect(m.writes[0]?.row).toMatchObject({ status: "rejected" });
  });
});
