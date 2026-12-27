import { expect, it } from "vitest";
import { CLOUD_NAV, cloudNavActive, cloudNeedsStation, cloudPart } from "@/lib/desk/cloud-nav";

it("marks exactly the pressed tab, for every tab", () => {
  for (const id of CLOUD_NAV) {
    expect(cloudNavActive(cloudPart(id, undefined))).toBe(id);
    expect(cloudNavActive(cloudPart(id, "plant-1"))).toBe(id);
  }
});
it("opens the plant list by default and the overview once a plant is chosen", () => {
  expect(cloudPart(undefined, undefined)).toBe("stations");
  expect(cloudPart(undefined, "plant-1")).toBe("station");
  expect(cloudPart("unknown", undefined)).toBe("stations");
});
it("keeps secondary screens under one tab", () => {
  expect(cloudNavActive("add")).toBe("stations");
  expect(cloudNavActive("account")).toBe("settings");
  expect(cloudNavActive("support")).toBe("station");
  expect(cloudNavActive("reports")).toBe("station");
});
it("opens settings and the account without a plant", () => {
  expect(cloudNeedsStation("settings")).toBe(false);
  expect(cloudNeedsStation("account")).toBe(false);
  expect(cloudNeedsStation("devices")).toBe(true);
});
