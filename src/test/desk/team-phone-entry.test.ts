import { beforeEach, afterEach, expect, it, vi } from "vitest";
const state = vi.hoisted(() => ({ unlocked: true, member: true, session: {} as Record<string, unknown> }));
vi.mock("@tanstack/react-start/server", () => ({
  getRequestHeader: () => "192.0.2.1",
  getCookie: () => undefined,
  deleteCookie: vi.fn(),
  setResponseHeader: vi.fn(),
  useSession: async () => ({
    data: state.session,
    clear: async () => { state.session = {}; },
    update: async (data: Record<string, unknown>) => { state.session = { ...state.session, ...data }; },
  }),
}));
vi.mock("@/lib/app-gate.server", () => ({ appUnlocked: async () => state.unlocked }));
vi.mock("@/lib/desk/user-team.server", () => ({
  findTeamMember: async (phone: string) => (state.member ? { id: "member-1", name: "Team", phone, active: true } : null),
  teamMemberActive: async () => true,
}));
vi.mock("@/lib/desk/db.server", () => ({ supabaseAdmin: {
  rpc: async () => ({ data: true, error: null }),
  from: () => ({ delete: () => ({ eq: async () => ({ error: null }) }) }),
} }));
import { enterTeamByEntryCode } from "@/lib/desk/team-access.server";
beforeEach(() => {
  vi.stubEnv("DESK_TEAM_PASSWORD", "test-shared-password-only");
  vi.stubEnv("DASHBOARD_PASSWORD", "test-separate-admin-password");
  vi.stubEnv("QUOTE_SESSION_SECRET", "test-encrypted-session-secret-at-least-32");
  state.unlocked = state.member = true;
  state.session = {};
});
afterEach(() => vi.unstubAllEnvs());

it("links a registered phone after the entry code, with no second password, so quotes carry the member", async () => {
  expect(await enterTeamByEntryCode("770000001")).toEqual({ mode: "user" });
  expect(state.session).toMatchObject({ mode: "user", teamId: "member-1" });
});
it("refuses a phone that is not a registered team member", async () => {
  state.member = false;
  await expect(enterTeamByEntryCode("770000009")).rejects.toThrow("غير مسجّل");
  expect(state.session).toEqual({});
});
it("refuses any phone on a browser that has not entered the entry code", async () => {
  state.unlocked = false;
  await expect(enterTeamByEntryCode("770000001")).rejects.toThrow();
  expect(state.session).toEqual({});
});
