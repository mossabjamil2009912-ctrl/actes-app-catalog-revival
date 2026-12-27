import { beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({ enabled: true, names: [] as string[], updates: [] as unknown[] }));
vi.mock("@tanstack/react-start", () => ({ createServerOnlyFn: (fn: unknown) => fn, createServerFn: () => ({ handler: (fn: unknown) => fn, inputValidator: () => ({ handler: (fn: unknown) => fn }) }) }));
vi.mock("@tanstack/react-start/server", () => ({
  setResponseHeader: vi.fn(),
  getCookie: () => undefined,
  deleteCookie: vi.fn(),
  getRequestHeader: () => undefined,
  useSession: async (config: { name: string }) => {
    state.names.push(config.name);
    return { data: config.name === "actes-public-calculation" ? { enabled: state.enabled } : {},
      update: async (data: unknown) => { state.updates.push(data); }, clear: vi.fn() };
  },
}));
import { enterPublicCalculation } from "@/lib/desk/public-calculation.functions";
import { requireCalculationAccess } from "@/lib/desk/public-calculation.server";
import { requireQuoteAccess } from "@/lib/desk/quote-access.server";
import { listQuotes, listCustomers, saveQuote, setKwhPrice, listBotTexts } from "@/lib/desk/crm.functions";
vi.mock("@/lib/desk/db.server", () => ({ supabaseAdmin: { from: () => { throw new Error("Private database must never be read"); } } }));
beforeEach(() => {
  state.enabled = true; state.names = []; state.updates = [];
  vi.stubEnv("QUOTE_SESSION_SECRET", "test-session-encryption-secret-at-least-32-characters");
  vi.stubEnv("DASHBOARD_PASSWORD", "test-admin-password");
});
it("opens without input in a separate cookie and grants no member/customer/admin identity", async () => {
  expect(await enterPublicCalculation({})).toEqual({ ok: true });
  expect(state.names).toEqual(["actes-public-calculation"]);
  expect(state.updates).toEqual([{ enabled: true }]);
});
it("allows calculation reads only, never private quote access", async () => {
  expect(await requireCalculationAccess("")).toEqual({ mode: "user" });
  await expect(requireQuoteAccess("", "test-admin-password", process.env["QUOTE_SESSION_SECRET"])).rejects.toThrow("غير مصرح");
});
it("does not give calculation access to a caller without any session", async () => {
  state.enabled = false;
  await expect(requireCalculationAccess("")).rejects.toThrow("غير مصرح");
});
it("preserves administrator access without treating the public cookie as administrator proof", async () => {
  expect(await requireCalculationAccess("test-admin-password")).toEqual({ mode: "admin", session: null });
  expect(state.names).toEqual([]);
});
it("denies archives, customers, saving and administrative changes before any database access", async () => {
  await expect(listQuotes({ data: { pw: "", teamArchive: true } })).rejects.toThrow("غير مصرح");
  await expect(listCustomers({ data: { pw: "" } })).rejects.toThrow();
  await expect(saveQuote({ data: { pw: "", customer_id: null, customer_name: null, phone: null, city: null, notes: null, items: [] } })).rejects.toThrow("غير مصرح");
  await expect(setKwhPrice({ data: { pw: "", price: 999 } })).rejects.toThrow();
  await expect(listBotTexts({ data: { pw: "" } })).rejects.toThrow();
});