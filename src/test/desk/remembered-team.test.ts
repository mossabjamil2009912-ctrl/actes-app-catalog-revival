import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  active: true,
  sessions: new Map<string, { data: Record<string, unknown>; clear: ReturnType<typeof vi.fn>; update: ReturnType<typeof vi.fn> }>(),
  configs: new Map<string, { maxAge: number; cookie: Record<string, unknown> }>(),
}));
vi.mock("@tanstack/react-start/server", () => ({
  setResponseHeader: vi.fn(),
  getCookie: () => state.sessions.get("actes-remembered-team")?.data["teamId"] ? "encrypted-test-cookie" : undefined,
  deleteCookie: vi.fn(),
  useSession: vi.fn(async (config: { name: string; maxAge: number; cookie: Record<string, unknown> }) => {
    state.configs.set(config.name, config);
    let session = state.sessions.get(config.name);
    if (!session) {
      session = { data: {}, clear: vi.fn(), update: vi.fn() };
      const current = session;
      current.clear.mockImplementation(async () => { current.data = {}; });
      current.update.mockImplementation(async (data: Record<string, unknown>) => { current.data = { ...current.data, ...data }; });
      state.sessions.set(config.name, current);
    }
    return session;
  }),
}));
vi.mock("@/lib/desk/user-team.server", () => ({ teamMemberActive: async () => state.active }));
import { clearRememberedTeamSession, rememberedTeamSession, restoreTeamSession } from "@/lib/desk/team-access.server";
import { deleteCookie } from "@tanstack/react-start/server";
import { quoteSession } from "@/lib/desk/quote-access.server";

const password = "test-shared-team-password";
const secret = "test-session-secret-more-than-32-characters";
const verified = { teamId: "team-label", teamPasswordVersion: createHash("sha256").update(password).digest("hex") };
beforeEach(() => {
  state.active = true; state.sessions.clear(); state.configs.clear();
  vi.stubEnv("DESK_TEAM_PASSWORD", password);
  vi.stubEnv("DASHBOARD_PASSWORD", "test-separate-admin-password");
  vi.stubEnv("QUOTE_SESSION_SECRET", secret);
});
afterEach(() => vi.unstubAllEnvs());

it("remembers the same browser for a renewable year without lengthening administrator/customer sessions", async () => {
  await rememberedTeamSession(); await quoteSession(secret);
  expect(state.configs.get("actes-remembered-team")).toMatchObject({
    maxAge: 365 * 86400,
    cookie: { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" },
  });
  expect(state.configs.get("actes-quote-access")?.maxAge).toBe(7 * 86400);
});
it("restores a verified remembered team after the short session expires", async () => {
  await (await rememberedTeamSession()).update(verified);
  expect(await restoreTeamSession(secret)).toBe(true);
  expect((await quoteSession(secret)).data).toEqual({ mode: "user", ...verified, quoteIds: [] });
  expect(state.sessions.get("actes-remembered-team")?.update).toHaveBeenCalledTimes(2);
});
it("upgrades an existing verified team login without asking for credentials again", async () => {
  await (await quoteSession(secret)).update({ mode: "user", ...verified, quoteIds: ["team-quote"] });
  expect(await restoreTeamSession(secret)).toBe(true);
  expect((await rememberedTeamSession()).data).toEqual(verified);
  expect((await quoteSession(secret)).data.quoteIds).toEqual(["team-quote"]);
});
it("does not give a new device remembered entry", async () => {
  expect(await restoreTeamSession(secret)).toBe(false);
  expect((await quoteSession(secret)).data).toEqual({});
});
it("invalidates remembered entry when the shared password changes", async () => {
  await (await rememberedTeamSession()).update(verified);
  vi.stubEnv("DESK_TEAM_PASSWORD", "test-changed-team-password");
  expect(await restoreTeamSession(secret)).toBe(false);
  expect((await rememberedTeamSession()).data).toEqual({});
});
it("invalidates remembered entry when the registered team label is disabled", async () => {
  await (await rememberedTeamSession()).update(verified); state.active = false;
  expect(await restoreTeamSession(secret)).toBe(false);
  expect((await rememberedTeamSession()).data).toEqual({});
});
it("keeps customer quote ownership out of the restored team session", async () => {
  await (await rememberedTeamSession()).update(verified);
  await (await quoteSession(secret)).update({ mode: "user", customer: true, quoteIds: ["customer-private-quote"] });
  expect(await restoreTeamSession(secret)).toBe(true);
  expect((await quoteSession(secret)).data).toEqual({ mode: "user", ...verified, quoteIds: [] });
});
it("never replaces an administrator session with remembered team access", async () => {
  await (await rememberedTeamSession()).update(verified);
  await (await quoteSession(secret)).update({ mode: "admin", quoteIds: [] });
  expect(await restoreTeamSession(secret)).toBe(false);
  expect((await quoteSession(secret)).data.mode).toBe("admin");
});
it("clears remembered credentials and deletes the partitioned cookie on explicit sign-out", async () => {
  await (await rememberedTeamSession()).update(verified);
  await clearRememberedTeamSession();
  expect((await rememberedTeamSession()).data).toEqual({});
  expect(deleteCookie).toHaveBeenCalledWith("actes-remembered-team", { httpOnly: true, secure: true, sameSite: "none", partitioned: true, path: "/" });
  expect(await restoreTeamSession(secret)).toBe(false);
});