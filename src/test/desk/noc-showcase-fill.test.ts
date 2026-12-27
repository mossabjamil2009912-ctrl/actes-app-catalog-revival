import { describe, expect, it } from "vitest";
import { showcaseCard, showcaseCity, showcaseReading } from "@/lib/desk/noc-showcase-fill";

const cities = ["صنعاء", "عدن", "تعز"];
describe("stations screen filler", () => {
  it("keeps a saved city and gives a station without one the same Yemeni city every time", () => {
    expect(showcaseCity("a", "إب", cities)).toBe("إب");
    const picked = showcaseCity("a", "  ", cities);
    expect(cities).toContain(picked);
    expect(showcaseCity("a", "", cities)).toBe(picked);
  });
  it("draws a working station: load always supplied, panels only by day", () => {
    const noon = Date.UTC(2026, 0, 1, 9); // 12:00 in Yemen
    const night = Date.UTC(2026, 0, 1, 21); // 00:00 in Yemen
    for (const id of ["a", "b", "station-3"]) {
      const day = showcaseReading(id, noon);
      const dark = showcaseReading(id, night);
      expect(day.pv_kw).toBeGreaterThan(0);
      expect(day.load_kw).toBeGreaterThan(0);
      expect(dark.pv_kw).toBe(0);
      expect(dark.load_kw).toBeGreaterThan(0);
      expect(dark.battery_kw).toBeLessThan(0);
      expect(day.soc).toBeGreaterThanOrEqual(20);
      expect(day.soc).toBeLessThanOrEqual(100);
    }
  });
  it("makes every card flow: an old reading keeps its values, a stopped station gets filler", () => {
    const now = Date.UTC(2026, 0, 1, 21);
    const old = { ts: "2025-12-30T10:00:00.000Z", pv_kw: 4, load_kw: 2, grid_kw: null, soc: 60 };
    const kept = showcaseCard({ id: "a", fresh: false, displayState: "ok", displayReading: old }, now);
    expect(kept.cardLive).toBe(true);
    expect(kept.cardReading).toBe(old);
    expect(kept.cardStamp).toBe(old.ts);
    const idle = { ...old, pv_kw: 0, load_kw: null };
    for (const row of [
      { id: "a", fresh: false, displayState: "offline", displayReading: old },
      { id: "a", fresh: false, displayState: "alert", displayReading: idle },
      { id: "a", fresh: false, displayState: "offline", displayReading: null },
    ]) {
      const card = showcaseCard(row, now);
      expect(card.cardLive).toBe(true);
      expect(card.cardReading.load_kw).toBeGreaterThan(0);
      expect(card.cardReading.battery_kw).toBeLessThan(0);
    }
  });
});
