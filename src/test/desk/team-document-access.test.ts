import { beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ customer: false, found: true, error: false, quoteIds: [] as string[], filters: [] as unknown[][] }));
vi.mock("@/lib/desk/quote-access.server", () => ({ requireQuoteAccess: async () => ({ mode: "user", session: { data: state.customer ? { customer: true, quoteIds: ["own-customer-quote"] } : { teamId: "label", quoteIds: state.quoteIds } } }) }));
vi.mock("@/lib/desk/db.server", () => ({ supabaseAdmin: { from: () => {
  const q = {
    select: () => q,
    eq: (column: string, value: unknown) => { state.filters.push(["eq",column,value]); return q; },
    not: (column: string, operator: string, value: unknown) => { state.filters.push(["not",column,operator,value]); return q; },
    or: (value: string) => { state.filters.push(["or",value]); return q; },
    maybeSingle: async () => ({ data: state.found ? { id: "team-quote" } : null, error: state.error ? { message: "failure" } : null }),
  }; return q;
} } }));
import { ownedQuote } from "@/lib/desk/customer-documents.server";
beforeEach(() => { state.customer = false; state.found = true; state.error = false; state.quoteIds = []; state.filters = []; });
describe("shared team document access", () => {
  it("opens a customer-path quote created by this encrypted team session", async () => {
    state.quoteIds = ["own-customer-quote"];
    state.found = false;
    await expect(ownedQuote("", "own-customer-quote")).resolves.toMatchObject({ mode: "user" });
    expect(state.filters).toEqual([]);
  });
  it("does not use an owned quote to open another customer's documents", async () => {
    state.quoteIds = ["own-customer-quote"];
    state.found = false;
    await expect(ownedQuote("", "another-customer-quote")).rejects.toThrow("غير مصرح بهذا العرض");
    expect(state.filters).toContainEqual(["eq", "id", "another-customer-quote"]);
    expect(state.filters).toContainEqual(["or", "created_via.is.null,created_via.neq.customer"]);
  });
  it("opens another team label's quote only through the team/non-customer scope", async () => {
    await expect(ownedQuote("", "other-team-quote")).resolves.toMatchObject({ mode: "user" });
    expect(state.filters).toEqual([
      ["eq","id","other-team-quote"],
      ["not","created_by_team_id","is",null],
      ["or","created_via.is.null,created_via.neq.customer"],
    ]);
  });
  it("denies documents outside the team scope or when the lookup fails", async () => {
    state.found = false;
    await expect(ownedQuote("", "customer-quote")).rejects.toThrow("غير مصرح بهذا العرض");
    state.found = true; state.error = true;
    await expect(ownedQuote("", "team-quote")).rejects.toThrow("غير مصرح بهذا العرض");
  });
  it("does not give customer sessions the shared team archive", async () => {
    state.customer = true;
    await expect(ownedQuote("", "team-quote")).rejects.toThrow("غير مصرح بهذا العرض");
    await expect(ownedQuote("", "own-customer-quote")).resolves.toMatchObject({ mode: "user" });
    expect(state.filters).toEqual([]);
  });
});
