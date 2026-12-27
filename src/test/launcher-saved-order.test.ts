import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { applyOrder, swapPlaces, validOrder } from "@/lib/launcher-order";

describe("saved order of the app list", () => {
  it("swaps the moved app with the app it is dropped on and leaves the rest in place", () => {
    expect(swapPlaces(["a", "b", "c", "d"], "d", "b")).toEqual(["a", "d", "c", "b"]);
  });

  it("shows the saved order, ignores removed apps and keeps new apps at the end", () => {
    const items = ["a", "b", "c", "d"];
    expect(applyOrder(items, ["c", "gone", "a"], (id) => id)).toEqual(["c", "a", "b", "d"]);
    expect(applyOrder(items, [], (id) => id)).toEqual(items);
  });

  it("refuses an order that drops, repeats or invents an app", () => {
    const known = ["a", "b", "c"];
    expect(validOrder(["c", "a", "b"], known)).toBe(true);
    expect(validOrder(["c", "a"], known)).toBe(false);
    expect(validOrder(["c", "a", "a"], known)).toBe(false);
    expect(validOrder(["c", "a", "x"], known)).toBe(false);
  });
});

describe("the phone app's pass to save the order", () => {
  beforeEach(() => {
    vi.stubEnv("DESK_TEAM_PASSWORD", "entry-code-123456");
    vi.stubEnv("DASHBOARD_PASSWORD", "administrator-123456");
    vi.stubEnv("QUOTE_SESSION_SECRET", "s".repeat(40));
  });
  afterEach(() => vi.unstubAllEnvs());

  it("is accepted until it expires, and never when altered or after the entry code changes", async () => {
    const { mintOrderPass, orderPassValid } = await import("@/lib/app-gate.server");
    const now = 1_000_000;
    const pass = mintOrderPass(now) ?? "";
    expect(orderPassValid(pass, now)).toBe(true);
    expect(orderPassValid(pass, now + 31 * 24 * 60 * 60 * 1000)).toBe(false);
    expect(orderPassValid(pass.replace(/^\d+/, String(now * 1000)), now)).toBe(false);
    expect(orderPassValid("", now)).toBe(false);
    vi.stubEnv("DESK_TEAM_PASSWORD", "another-code-123456");
    expect(orderPassValid(pass, now)).toBe(false);
  });
});
