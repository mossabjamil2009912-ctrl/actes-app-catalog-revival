import { describe, expect, mock, test } from "bun:test";

mock.module("@react-native-async-storage/async-storage", () => ({
  default: { getItem: async () => null, setItem: async () => {} },
}));

const { applyOrder, swapPlaces, takeOrderPass } = await import("./app-order");

const apps = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];

describe("app list order", () => {
  test("moving an app swaps it with the app it is dropped on and leaves the rest in place", () => {
    expect(swapPlaces(["a", "b", "c", "d"], "a", "c")).toEqual(["c", "b", "a", "d"]);
  });

  test("the saved order is shown; removed apps are ignored and new apps stay at the end", () => {
    expect(applyOrder(apps, ["c", "gone", "a"]).map((app) => app.id)).toEqual(["c", "a", "b", "d"]);
    expect(applyOrder(apps, []).map((app) => app.id)).toEqual(["a", "b", "c", "d"]);
  });

  test("only the pass message is taken as a pass", () => {
    expect(takeOrderPass("actes-order:123.abc")).toBe(true);
    expect(takeOrderPass("actes-gate:open")).toBe(false);
  });
});
