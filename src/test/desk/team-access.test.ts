import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({
  active: true, member: true, allow: true, failure: false,
  calls: [] as [string, Record<string, unknown>][],
  session: {} as Record<string, unknown>, clear: vi.fn(), find: vi.fn(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: (name: string) => name === "cf-connecting-ip" ? "192.0.2.1" : null,
  setResponseHeader: vi.fn(),
  useSession: async () => ({ data: state.session, clear: state.clear, update: async (data: Record<string, unknown>) => { state.session = { ...state.session, ...data }; } }),
}));
vi.mock("@/lib/desk/user-team.server", () => ({
  findTeamMember: async (phone: string) => { state.find(phone); return state.member ? { id: "team-label", name: "Team", phone, active: true } : null; },
  teamMemberActive: async () => state.active,
}));
vi.mock("@/lib/desk/db.server", () => ({ supabaseAdmin: {
  rpc: async (name: string, args: Record<string, unknown>) => { state.calls.push([name, args]); return { data: state.allow, error: state.failure ? { message: "failure" } : null }; },
  from: () => ({ delete: () => ({ eq: async () => ({ error: null }) }) }),
} }));
import { enterTeam, teamSessionActive } from "@/lib/desk/team-access.server";
const password = "test-shared-password-only";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
beforeEach(() => {
  vi.stubEnv("DESK_TEAM_PASSWORD", password);
  vi.stubEnv("DASHBOARD_PASSWORD", "test-separate-admin-password");
  vi.stubEnv("QUOTE_SESSION_SECRET", "test-encrypted-session-secret-at-least-32");
  state.active = state.member = state.allow = true; state.failure = false;
  state.calls = []; state.session = {}; state.clear.mockClear(); state.find.mockClear();
});
afterEach(() => vi.unstubAllEnvs());
describe("shared team entry", () => {
  it("enters without device approval and treats the phone as a label, not an administrator", async () => {
    expect(await enterTeam("770000001", password)).toEqual({ mode: "user" });
    expect(state.session).toEqual({ mode: "user", teamId: "team-label", teamPasswordVersion: hash(password), quoteIds: [] });
    expect(state.calls.map(([name]) => name)).toEqual(["take_desk_team_attempt", "take_desk_team_attempt", "return_desk_team_attempt"]);
    expect(state.calls[0]?.[1]).toMatchObject({ _limit: 30, _seconds: 900 });
    expect(state.calls[1]?.[1]).toMatchObject({ _limit: 3000, _seconds: 3600 });
  });
  it("rejects a wrong password before looking up the phone or creating a session", async () => {
    await expect(enterTeam("770000001", "wrong")).rejects.toThrow("تأكد من رقم الهاتف وكلمة المرور");
    expect(state.find).not.toHaveBeenCalled(); expect(state.session).toEqual({});
  });
  it("does not reveal an unknown or disabled phone", async () => {
    state.member = false;
    await expect(enterTeam("770000099", password)).rejects.toThrow("تأكد من رقم الهاتف وكلمة المرور");
    expect(state.session).toEqual({});
  });
  it("refuses short shared passwords and reuse of the administrator password", async () => {
    vi.stubEnv("DESK_TEAM_PASSWORD", "short");
    await expect(enterTeam("770000001", "short")).rejects.toThrow("12");
    vi.stubEnv("DESK_TEAM_PASSWORD", "test-separate-admin-password");
    await expect(enterTeam("770000001", "test-separate-admin-password")).rejects.toThrow("منفصلة");
  });
  it("stops at the address limit before consuming the shared limit", async () => {
    state.allow = false;
    await expect(enterTeam("770000001", password)).rejects.toThrow("محاولات كثيرة");
    expect(state.calls).toHaveLength(1); expect(state.find).not.toHaveBeenCalled();
  });
  it("fails closed if the attempt counter fails", async () => {
    state.failure = true;
    await expect(enterTeam("770000001", password)).rejects.toThrow("محاولات كثيرة");
    expect(state.session).toEqual({});
  });
  it("ends sessions when the shared password changes or the label becomes inactive", async () => {
    expect(await teamSessionActive("team-label", hash(password))).toBe(true);
    vi.stubEnv("DESK_TEAM_PASSWORD", "changed-test-shared-password");
    expect(await teamSessionActive("team-label", hash(password))).toBe(false);
    vi.stubEnv("DESK_TEAM_PASSWORD", password); state.active = false;
    expect(await teamSessionActive("team-label", hash(password))).toBe(false);
  });
  it("rejects legacy device sessions without a password version", async () => {
    expect(await teamSessionActive("team-label", undefined)).toBe(false);
  });
});
