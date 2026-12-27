import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => {
  const data: { unlocked?: boolean; credentialVersion?: string } = {};
  return ({
  session: { data, update: vi.fn(), clear: vi.fn() },
  limit: vi.fn(), role: vi.fn(), sessionConfig: vi.fn(),
});
});
vi.mock("@tanstack/react-start/server", () => ({
  useSession: async (config: unknown) => { state.sessionConfig(config); return state.session; },
  getRequestHeader: () => "test-caller",
}));
vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    rpc: (...args: unknown[]) => state.limit(...args),
    from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: () => state.role() }) }) }) }),
  },
}));
import { isPublisherUnlocked, passwordMatches, unlockPublisher } from "@/lib/social/publisher-security.server";
describe("shared publisher access", () => {
  beforeEach(() => {
    vi.stubEnv("ACTES_PUBLISHER_PASSWORD", "test-only-password");
    vi.stubEnv("ACTES_PUBLISHER_SESSION_SECRET", "test-only-session-key-long-enough-12345");
    state.session.data = {};
    state.session.update.mockImplementation(async (data) => { state.session.data = data; });
    state.limit.mockResolvedValue({ data: true, error: null });
    state.role.mockResolvedValue({ data: { role: "publisher" }, error: null });
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });
  it("rejects a wrong password without opening a session", async () => {
    expect((await unlockPublisher("wrong-password")).ok).toBe(false);
    expect(state.session.update).not.toHaveBeenCalled();
  });
  it("opens the session only for the configured password and publishing role", async () => {
    expect((await unlockPublisher("test-only-password")).ok).toBe(true);
    expect(await isPublisherUnlocked()).toBe(true);
  });
  it("keeps signed-out visitors locked", async () => expect(await isPublisherUnlocked()).toBe(false));
  it("remembers this browser for 400 days and renews verified access on use", async () => {
    await unlockPublisher("test-only-password");
    state.session.update.mockClear();
    expect(await isPublisherUnlocked()).toBe(true);
    expect(state.sessionConfig).toHaveBeenLastCalledWith(expect.objectContaining({
      maxAge: 60 * 60 * 24 * 400,
      cookie: { httpOnly: true, secure: true, sameSite: "none", path: "/" },
    }));
    expect(state.session.update).toHaveBeenCalledWith(state.session.data);
  });
  it("never renews signed-out access", async () => {
    expect(await isPublisherUnlocked()).toBe(false);
    expect(state.session.update).not.toHaveBeenCalled();
  });
  it("refuses login when the durable attempt limit rejects the caller", async () => {
    state.limit.mockResolvedValue({ data: false, error: null });
    expect((await unlockPublisher("test-only-password")).ok).toBe(false);
    expect(state.session.update).not.toHaveBeenCalled();
  });
  it("fails closed when the attempt limiter is unavailable", async () => {
    state.limit.mockResolvedValue({ data: null, error: { message: "unavailable" } });
    expect((await unlockPublisher("test-only-password")).ok).toBe(false);
  });
  it("does not grant publishing when the protected role is revoked", async () => {
    state.role.mockResolvedValue({ data: null, error: null });
    expect((await unlockPublisher("test-only-password")).ok).toBe(false);
  });
  it("invalidates existing sessions after password rotation", async () => {
    await unlockPublisher("test-only-password");
    vi.stubEnv("ACTES_PUBLISHER_PASSWORD", "replacement-test-only-password");
    state.session.update.mockClear();
    expect(await isPublisherUnlocked()).toBe(false);
    expect(state.session.update).not.toHaveBeenCalled();
  });
  it("compares different-length passwords safely", () => expect(passwordMatches("x", "test-only-password")).toBe(false));
});
