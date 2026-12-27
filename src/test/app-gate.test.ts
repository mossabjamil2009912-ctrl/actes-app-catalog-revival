import { beforeEach, describe, expect, it, vi } from "vitest";
import { GATE_OPEN_MESSAGE, GATE_PW } from "@/lib/app-gate";
import { GATE_OPEN_MESSAGE as PHONE_MESSAGE } from "../../expo/lib/app-list";

const state = vi.hoisted(() => ({ cookie: false, data: {} as { version?: string } }));
vi.mock("@tanstack/react-start/server", () => ({
  getCookie: () => (state.cookie ? "sealed" : undefined),
  deleteCookie: () => {
    state.cookie = false;
  },
  getRequestHeader: () => "203.0.113.5",
  setResponseHeader: () => {},
  useSession: async () => ({
    data: state.data,
    update: async (value: { version?: string }) => {
      state.data = value;
      state.cookie = true;
    },
    clear: async () => {
      state.data = {};
    },
  }),
}));
vi.mock("@/lib/desk/db.server", () => ({
  supabaseAdmin: {
    rpc: async () => ({ data: true, error: null }),
    from: () => ({ delete: () => ({ eq: async () => ({ error: null }) }) }),
  },
}));

const ADMIN = "administrator-secret-1";
const CODE = "one-entry-code-for-all";

describe("app entry code", () => {
  beforeEach(() => {
    state.cookie = false;
    state.data = {};
    process.env["DASHBOARD_PASSWORD"] = ADMIN;
    process.env["DESK_TEAM_PASSWORD"] = CODE;
    process.env["QUOTE_SESSION_SECRET"] = "s".repeat(40);
  });

  it("stays locked until the right code is entered, then opens everything for staff", async () => {
    const gate = await import("@/lib/app-gate.server");
    expect(await gate.appUnlocked()).toBe(false);
    expect(await gate.staffAccess(GATE_PW)).toBe(false);
    expect((await gate.unlockApp("wrong-code")).ok).toBe(false);
    expect(await gate.appUnlocked()).toBe(false);
    expect((await gate.unlockApp(CODE)).ok).toBe(true);
    expect(await gate.appUnlocked()).toBe(true);
    expect(await gate.staffAccess(GATE_PW)).toBe(true);
    // An unlocked browser still needs to send the marker; arbitrary text is not a password.
    expect(await gate.staffAccess("")).toBe(false);
  });

  it("never opens administrator-only actions, and the administrator password is not an entry code", async () => {
    const gate = await import("@/lib/app-gate.server");
    await gate.unlockApp(CODE);
    expect(gate.adminAccess(GATE_PW)).toBe(false);
    expect(gate.adminAccess(CODE)).toBe(false);
    expect(gate.adminAccess(ADMIN)).toBe(true);
    expect(await gate.staffAccess(ADMIN)).toBe(true);
  });

  it("locks every device when the code changes, and on sign-out", async () => {
    const gate = await import("@/lib/app-gate.server");
    await gate.unlockApp(CODE);
    process.env["DESK_TEAM_PASSWORD"] = "another-entry-code-2";
    expect(await gate.appUnlocked()).toBe(false);
    process.env["DESK_TEAM_PASSWORD"] = CODE;
    expect(await gate.appUnlocked()).toBe(true);
    await gate.lockApp();
    expect(await gate.appUnlocked()).toBe(false);
  });

  it("refuses a code equal to the administrator password", async () => {
    process.env["DESK_TEAM_PASSWORD"] = ADMIN;
    const gate = await import("@/lib/app-gate.server");
    expect((await gate.unlockApp(ADMIN)).ok).toBe(false);
  });

  it("the phone app waits for the same message the site posts", () => {
    expect(PHONE_MESSAGE).toBe(GATE_OPEN_MESSAGE);
  });
});
