import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  mode: null as "user" | "admin" | null,
  quoteIds: [] as string[],
  teamId: "team-1" as string | undefined,
  active: true,
  teamPasswordVersion: "current-version" as string | undefined,
  approved: true,
}));
vi.mock("@/lib/desk/user-team.server", () => ({ teamMemberActive: vi.fn(async () => state.active) }));
vi.mock("@/lib/desk/team-access.server", () => ({ restoreTeamSession: vi.fn(async () => false), teamSessionActive: vi.fn(async (_teamId: string, version: string | undefined) => state.active && state.approved && version === "current-version") }));
vi.mock("@tanstack/react-start/server", () => ({
  useSession: vi.fn(async () => ({
    data: { mode: state.mode, quoteIds: state.quoteIds, teamId: state.teamId, teamPasswordVersion: state.teamPasswordVersion },
    clear: vi.fn(),
  })),
  sealSession: vi.fn(async () => "test-sealed-user-session"),
}));
import {
  passwordMatches,
  requireQuoteAccess,
  sealQuoteUserSession,
} from "@/lib/desk/quote-access.server";

describe("Quote-only access", () => {
  beforeEach(() => {
    state.mode = null;
    state.quoteIds = [];
    state.teamId = "team-1";
    state.active = true;
    state.approved = true;
    state.teamPasswordVersion = "current-version";
  });
  const secret = "test-only-session-encryption-key-of-64-characters-not-a-real-secret";
  it("seals a verified user session for cookie-independent transport", async () => {
    state.mode = "user";
    expect(await sealQuoteUserSession(secret)).toBe("test-sealed-user-session");
  });
  it("never exports an administrator session", async () => {
    state.mode = "admin";
    expect(await sealQuoteUserSession(secret)).toBe("");
  });
  it("never exports a signed-out session", async () => {
    expect(await sealQuoteUserSession(secret)).toBe("");
  });
  it("rejects quote reads without a verified session", async () => {
    await expect(requireQuoteAccess("", "test-admin", secret)).rejects.toThrow("غير مصرح");
  });
  it("permits the verified user to access quote calculations without the admin password", async () => {
    state.mode = "user";
    expect((await requireQuoteAccess("", "test-admin", secret)).mode).toBe("user");
  });
  it("does not turn a user session into administrator access", async () => {
    state.mode = "user";
    const access = await requireQuoteAccess("test-user", "test-admin", secret);
    expect(access.mode).toBe("user");
    expect(passwordMatches("test-user", "test-admin")).toBe(false);
  });
  it("keeps existing administrator credentials working", async () => {
    expect(await requireQuoteAccess("test-admin", "test-admin", secret)).toEqual({
      mode: "admin",
      session: null,
    });
  });
  it("rejects missing passwords and different length passwords safely", () => {
    expect(passwordMatches("", undefined)).toBe(false);
    expect(passwordMatches("x", "test-admin")).toBe(false);
    expect(passwordMatches("test-admin", "test-admin")).toBe(true);
  });
  it("retains only the current user's quote IDs rather than exposing all saved quotes", async () => {
    state.mode = "user";
    state.quoteIds = ["user-quote-1"];
    const access = await requireQuoteAccess("", "test-admin", secret);
    expect(access.session?.data.quoteIds).toEqual(["user-quote-1"]);
    expect(access.session?.data.quoteIds).not.toContain("admin-quote-1");
  });
  it("rejects a user session without a team member", async () => {
    state.mode = "user";
    state.teamId = undefined;
    await expect(requireQuoteAccess("", "test-admin", secret)).rejects.toThrow("غير مصرح");
  });
  it("rejects a team member who was removed or paused", async () => {
    state.mode = "user";
    state.active = false;
    await expect(requireQuoteAccess("", "test-admin", secret)).rejects.toThrow("غير مصرح");
  });
  it("rejects requests when the shared gate is no longer valid", async () => {
    state.mode = "user";
    state.approved = false;
    await expect(requireQuoteAccess("", "test-admin", secret)).rejects.toThrow("غير مصرح");
  });
  it("rejects old device sessions without the shared password version", async () => {
    state.mode = "user";
    state.teamPasswordVersion = undefined;
    await expect(requireQuoteAccess("", "test-admin", secret)).rejects.toThrow("غير مصرح");
  });
});
