import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  session: { data: {} as Record<string, unknown>, update: vi.fn() },
  insert: vi.fn(),
  device: null as { phone: string; name: string; created_at: string } | null,
  update: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => ({
  inputValidator: () => ({ handler: (handler: (arg: { data: unknown }) => unknown) => handler }),
}) }));
vi.mock("@/lib/desk/quote-access.server", () => ({ quoteSession: async () => mocks.session }));
vi.mock("@/lib/desk/db.server", () => ({ supabaseAdmin: { from: () => ({
  select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: mocks.device }) }) }),
  insert: mocks.insert,
  update: (row: unknown) => ({ eq: () => mocks.update(row) }),
}) } }));
import { supportState, supportStart } from "@/lib/desk/customer-support.functions";
const call = (fn: unknown, data: unknown) => (fn as (arg: { data: unknown }) => Promise<unknown>)({ data });
beforeEach(() => {
  vi.clearAllMocks();
  mocks.session.data = { customer: true, contactPhone: "+967770000000" };
  mocks.insert.mockResolvedValue({ error: null });
  mocks.update.mockResolvedValue({ error: null });
  mocks.device = null;
});
describe("support uses customer entry phone without granting historical access", () => {
  it("opens support directly with the initial name and phone and a fresh cutoff", async () => {
    mocks.session.data["name"] = "عميل البداية";
    mocks.device = { phone: "+967770000000", name: "اسم قديم", created_at: "2026-01-01" };
    expect(await call(supportState, { deviceId: "a".repeat(32) })).toEqual({ phone: "+967770000000", name: "عميل البداية", knownPhone: "+967770000000" });
    expect(mocks.session.update).toHaveBeenCalledWith(expect.objectContaining({ supportSince: expect.not.stringMatching("2026-01-01") }));
  });
  it("does not reset this active customer's support cutoff on reload", async () => {
    mocks.session.data = { customer: true, contactPhone: "+967770000000", phone: "+967770000000", name: "عميل", supportSince: "2026-12-24" };
    await call(supportState, { deviceId: "a".repeat(32) });
    expect(mocks.session.update).not.toHaveBeenCalled();
  });
  it("returns the known contact number but does not mark support registered", async () => {
    expect(await call(supportState, { deviceId: "a".repeat(32) })).toEqual({ phone: null, name: null, knownPhone: "+967770000000" });
  });
  it("starts with only the name and stored contact phone, using a new history cutoff", async () => {
    await call(supportStart, { deviceId: "a".repeat(32), name: "عميل" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: "+967770000000", name: "عميل" }));
    expect(mocks.session.update).toHaveBeenCalledWith(expect.objectContaining({ phone: "+967770000000", supportSince: expect.any(String) }));
  });
  it("uses the WhatsApp entry phone without asking again", async () => {
    mocks.session.data = { customer: true, phone: "+967770000001" };
    await call(supportStart, { deviceId: "a".repeat(32), name: "عميل" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: "+967770000001" }));
  });
  it("does not accept a different client phone over the known number", async () => {
    await call(supportStart, { deviceId: "a".repeat(32), name: "عميل", phone: "770000002" });
    expect(mocks.insert).toHaveBeenCalledWith(expect.objectContaining({ phone: "+967770000000" }));
  });
  it("requires a valid phone when none is known", async () => {
    mocks.session.data = { customer: true };
    await expect(call(supportStart, { deviceId: "a".repeat(32), name: "عميل" })).rejects.toThrow("رقم غير صحيح");
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it("does not restore another customer's support details on the same browser", async () => {
    mocks.device = { phone: "+967770000002", name: "عميل سابق", created_at: "2026-01-01" };
    expect(await call(supportState, { deviceId: "a".repeat(32) })).toEqual({ phone: null, name: null, knownPhone: "+967770000000" });
    expect(mocks.session.update).not.toHaveBeenCalled();
    await call(supportStart, { deviceId: "a".repeat(32), name: "عميل جديد" });
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ phone: "+967770000000", name: "عميل جديد" }));
    expect(mocks.session.update).toHaveBeenCalledWith(expect.objectContaining({ supportSince: expect.not.stringMatching("2026-01-01") }));
  });
});