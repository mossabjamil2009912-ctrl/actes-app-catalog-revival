import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  mode: "user",
  customer: false,
  quoteIds: [] as string[],
  filter: [] as string[],
  insertedCustomerId: null as string | null,
  insertedTeamId: null as string | null,
  insertedItems: [] as unknown[],
  rows: [{ id: "own-quote" }],
  dbCalls: 0,
}));
vi.mock("@/lib/desk/user-team.server", () => ({
  teamMemberActive: async (id: string) => id === "verified-team-member",
}));
vi.mock("@/lib/desk/team-access.server", () => ({
  teamSessionActive: async (id: string, version: string | undefined) => id === "verified-team-member" && version === "current-version",
}));
vi.mock("@tanstack/react-start", () => ({
  createServerOnlyFn: (fn: unknown) => fn,
  createServerFn: () => ({
    inputValidator: () => ({ handler: (fn: unknown) => fn }),
    handler: (fn: unknown) => fn,
  }),
}));
vi.mock("@tanstack/react-start/server", () => ({
  useSession: async () => ({
    data: { mode: state.mode, quoteIds: state.quoteIds, teamId: state.customer ? undefined : "verified-team-member", customer: state.customer, teamPasswordVersion: "current-version" },
    update: async (d: { quoteIds: string[] }) => {
      state.quoteIds = d.quoteIds;
    },
  }),
}));
vi.mock("@/lib/desk/db.server", () => ({
  supabaseAdmin: {
    from: () => {
      state.dbCalls++;
      const query = {
        select: () => query,
        order: () => query,
        limit: () => query,
        not: (column: string, operator: string, value: unknown) => { state.filter.push(`${column}:${operator}:${value}`); return query; },
        or: (value: string) => { state.filter.push(value); return query; },
        eq: (column: string, value: unknown) => { state.filter.push(`${column}:eq:${value}`); return query; },
        in: (_column: string, ids: string[]) => {
          state.filter = ids;
          return query;
        },
        insert: (d: { customer_id: string | null; created_by_team_id: string | null; items: unknown[] }) => {
          state.insertedCustomerId = d.customer_id;
          state.insertedTeamId = d.created_by_team_id;
          state.insertedItems = d.items;
          return query;
        },
        single: async () => ({ data: { id: "own-quote", quote_no: "Q-1" }, error: null }),
        then: (resolve: (v: unknown) => void) => resolve({ data: state.rows, error: null }),
      };
      return query;
    },
  },
}));
import {
  listCustomers,
  listQuotes,
  saveQuote,
  setKwhPrice,
  saveCatalogItem,
  listBotTexts,
} from "@/lib/desk/crm.functions";

describe("Quote user server permissions", () => {
  beforeEach(() => {
    vi.stubEnv("DASHBOARD_PASSWORD", "test-admin-password");
    vi.stubEnv("QUOTE_SESSION_SECRET", "test-session-encryption-secret-at-least-32-characters");
    state.mode = "user";
    state.customer = false;
    state.quoteIds = [];
    state.filter = [];
    state.dbCalls = 0;
    state.insertedCustomerId = null;
    state.insertedTeamId = null;
  });
  it("denies customer conversations to a quote user before reading the database", async () => {
    await expect(listCustomers({ data: { pw: "" } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies changes to the shared electricity price", async () => {
    await expect(setKwhPrice({ data: { pw: "", price: 999 } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies changes to catalog prices", async () => {
    await expect(
      saveCatalogItem({
        data: {
          pw: "",
          key: "item",
          name: "item",
          price: 999,
          unit: null,
          pdf_url: null,
          active: true,
        },
      }),
    ).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("denies access to the bot path editor", async () => {
    await expect(listBotTexts({ data: { pw: "" } })).rejects.toThrow();
    expect(state.dbCalls).toBe(0);
  });
  it("returns only the signed-in team member's own quotes", async () => {
    expect(await listQuotes({ data: { pw: "" } })).toEqual(state.rows);
    expect(state.filter).toEqual(["created_by_team_id:eq:verified-team-member", "created_via.is.null,created_via.neq.customer"]);
  });
  it("does not widen a member to the whole team with the archive flag", async () => {
    state.quoteIds = ["own-quote"];
    await listQuotes({ data: { pw: "", teamArchive: true } });
    expect(state.filter).toEqual(["created_by_team_id:eq:verified-team-member", "created_via.is.null,created_via.neq.customer"]);
  });
  it("keeps customer sessions limited to their own quote IDs", async () => {
    state.customer = true;
    expect(await listQuotes({ data: { pw: "" } })).toEqual([]);
    state.quoteIds = ["customer-own-quote"];
    await listQuotes({ data: { pw: "" } });
    expect(state.filter).toEqual(["customer-own-quote"]);
  });
  it("does not turn the archive flag into shared access for a customer", async () => {
    state.customer = true;
    state.quoteIds = ["customer-own-quote"];
    await listQuotes({ data: { pw: "", teamArchive: true } });
    expect(state.filter).toEqual(["customer-own-quote"]);
  });
  it("prevents attaching the user's quote to a private CRM customer and records ownership", async () => {
    await saveQuote({
      data: {
        pw: "",
        customer_id: "private-customer",
        customer_name: "Quote customer",
        phone: null,
        city: null,
        notes: null,
        items: [{ key: "panel", name: "Panel", unit: null, price: 100, qty: 1, specs: [] }],
      },
    });
    expect(state.insertedCustomerId).toBeNull();
    expect(state.insertedTeamId).toBe("verified-team-member");
    expect(state.quoteIds).toEqual(["own-quote"]);
  });
  it("saves independent string connections with the edited quote items", async () => {
    const connections = [{ inverter: 1, mppt: 1, panels: 5 }, { inverter: 1, mppt: 2, panels: 6 }];
    await saveQuote({ data: {
      pw: "", customer_id: null, customer_name: "Test", phone: null, city: null, notes: null,
      items: [{ key: "INV_DEYE_8K_1P", name: "إنفرتر", unit: null, price: 100, qty: 2, specs: [], pvConnections: connections }],
    } });
    expect(state.insertedItems).toEqual([expect.objectContaining({ qty: 2, pvConnections: connections })]);
  });
});
