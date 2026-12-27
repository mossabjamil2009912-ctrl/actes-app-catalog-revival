import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  quote: { data: {} as Record<string, unknown>, clear: vi.fn(), update: vi.fn() },
  remembered: { data: {} as Record<string, unknown>, update: vi.fn() },
  config: {} as Record<string, unknown>,
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  handler: (handler: (arg: { data: unknown }) => unknown) => handler,
  inputValidator: (validate: (data: unknown) => unknown) => ({ handler: (handler: (arg: { data: unknown }) => unknown) =>
    (arg: { data: unknown }) => handler({ data: validate(arg.data) }) }),
}) }));
vi.mock("@tanstack/react-start/server", () => ({
  setResponseHeader: vi.fn(),
  useSession: async (config: Record<string, unknown>) => { state.config = config; return state.remembered; },
}));
vi.mock("@/lib/desk/quote-access.server", () => ({ quoteSession: async () => state.quote }));
import { enterCustomer } from "@/lib/desk/customer-link.functions";
import { makeCustomerToken } from "@/lib/desk/customer-link.server";
const enter = (data: unknown) => (enterCustomer as unknown as (arg: { data: unknown }) => Promise<unknown>)({ data });
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("QUOTE_SESSION_SECRET", "test-session-secret-longer-than-32-characters");
  vi.stubEnv("BOT_INGEST_SECRET", "test-bot-secret");
  state.quote.data = {}; state.remembered.data = {};
  state.quote.clear.mockImplementation(async () => { state.quote.data = {}; });
  state.quote.update.mockImplementation(async (data: Record<string, unknown>) => { state.quote.data = { ...state.quote.data, ...data }; });
  state.remembered.update.mockImplementation(async (data: Record<string, unknown>) => { state.remembered.data = { ...data }; });
});
afterEach(() => vi.unstubAllEnvs());

it("new browser requires contact entry", async () => {
  expect(await enter({})).toMatchObject({ phone: null, name: null });
});
it("collects name and phone together and remembers labels securely for a year", async () => {
  expect(await enter({ name: "  عميل أكتس  ", phone: "770000000" })).toMatchObject({ name: "عميل أكتس", phone: "+967770000000" });
  expect(state.remembered.data).toEqual({ name: "عميل أكتس", contactPhone: "+967770000000" });
  expect(state.config).toMatchObject({ maxAge: 365 * 86400, cookie: { httpOnly: true, secure: true, partitioned: true, sameSite: "none" } });
  expect(state.quote.data).not.toHaveProperty("phone");
  expect(state.quote.data).not.toHaveProperty("teamId");
});
it("rejects missing names and invalid numbers", async () => {
  await expect(enter({ phone: "770000000" })).rejects.toThrow("اكتب اسمك");
  await expect(enter({ phone: "123", name: "عميل" })).rejects.toThrow("رقم غير صحيح");
});
it("reopens after short-session expiry with contact only, never former quote/history rights", async () => {
  await enter({ name: "عميل", phone: "770000000" });
  state.quote.data = { mode: "user", teamId: "team-member", quoteIds: ["team-quote"] };
  expect(await enter({})).toMatchObject({ phone: "+967770000000", name: "عميل" });
  expect(state.quote.data).toEqual({ mode: "user", customer: true, contactPhone: "+967770000000", name: "عميل", quoteIds: [] });
});
it("retains only this active customer's owned quote IDs on reload", async () => {
  await enter({ name: "عميل", phone: "770000000" });
  state.quote.data["quoteIds"] = ["owned"];
  await enter({});
  expect(state.quote.data["quoteIds"]).toEqual(["owned"]);
});
it("WhatsApp entry for a different customer drops previous name, quotes and support cutoff", async () => {
  await enter({ name: "عميل سابق", phone: "770000000" });
  state.quote.data["quoteIds"] = ["old-quote"];
  state.quote.data["supportSince"] = "2026-01-01";
  const t = makeCustomerToken("967770000001", "test-bot-secret");
  expect(await enter({ t })).toMatchObject({ phone: "+967770000001", name: null });
  expect(state.quote.data["quoteIds"]).toEqual([]);
  expect(state.quote.data).not.toHaveProperty("supportSince");
  expect(await enter({ name: "عميل جديد", phone: "770000001" })).toMatchObject({ name: "عميل جديد", phone: "+967770000001" });
});