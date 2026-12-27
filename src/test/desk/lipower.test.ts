import { afterEach, expect, it, vi } from "vitest";
import { lipowerCapacityKwp, lipowerReading } from "@/lib/desk/telemetry/lipower-data";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
});

const field = (value: unknown, unit: string) => ({ value, unit });
const flow = (time: string, fields: Record<string, unknown>, cards: Record<string, unknown> = {}) => ({
  deviceAttributeState: { time, fields },
  ...Object.fromEntries(Object.entries(cards).map(([k, v]) => [k, { value: v }])),
});

it("reads a station from its devices' tagged values and keeps the provider's time", () => {
  const r = lipowerReading(
    [{ dailyProducedQuantity: 3.2 }, { dailyProducedQuantity: 2.3 }],
    [
      flow(
        "2026-12-27T14:24:12Z",
        {
          batteryCapacity: field(96, "%"),
          batteryVoltage: field(50, "V"),
          batteryChargingCurrent: field(0, "A"),
          batteryDischargeCurrent: field(8, "A"),
        },
        { pvPanelFlow: field(1.2, "kW"), loadFlow: field(0.3, "kW"), gridFlow: field(0, "kW") },
      ),
      flow("2026-12-27T14:26:34Z", { outputActivePower: field(200, "W"), mainsPower: field(0.5, "kW") }),
    ],
  );
  expect(r.ts).toBe("2026-12-27T14:26:34.000Z");
  expect(r.pvKw).toBe(1.2);
  expect(r.loadKw).toBe(0.5);
  expect(r.gridKw).toBe(-0.5);
  expect(r.soc).toBe(96);
  expect(r.batteryV).toBe(50);
  expect(r.batteryKw).toBe(-0.4);
  expect(r.dayPvKwh).toBe(5.5);
  expect(r.faults).toEqual([]);
});

it("leaves a value unknown when its unit is not the expected one, and invents no time", () => {
  const r = lipowerReading([], [flow("", { batteryCapacity: field(52, "V"), pvPower: field(3, "A") })]);
  expect(r.ts).toBe("");
  expect(r.soc).toBeNull();
  expect(r.pvKw).toBeNull();
  expect(r.gridKw).toBeNull();
  expect(r.dayPvKwh).toBeNull();
});

it("reads an owner-typed capacity in watts as kilowatts", () => {
  expect(lipowerCapacityKwp(6)).toBe(6);
  expect(lipowerCapacityKwp(5000)).toBe(5);
  expect(lipowerCapacityKwp(750)).toBe(0.75);
  expect(lipowerCapacityKwp(48)).toBe(48);
  expect(lipowerCapacityKwp(0)).toBeNull();
});

it("submits the credentials once and does not retry a rejected sign-in", async () => {
  vi.stubEnv("LIPOWER_ACCOUNT", "trial-account");
  vi.stubEnv("LIPOWER_PASSWORD", "test-password");
  const fetchMock = vi.fn(async (_url: string | URL, init?: RequestInit) => {
    expect(String(init?.body)).not.toContain("test-password");
    return Response.json({ code: 20007, message: "account error", data: null });
  });
  vi.stubGlobal("fetch", fetchMock);
  const { lipowerStations } = await import("@/lib/desk/telemetry/lipower.server");
  await expect(lipowerStations()).rejects.toThrow("رفضت Solar of Things الدخول");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it("does not ask a disconnected station for live values", async () => {
  vi.stubEnv("LIPOWER_ACCOUNT", "trial-account");
  vi.stubEnv("LIPOWER_PASSWORD", "test-password");
  const paths: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const path = new URL(String(url)).pathname;
      paths.push(path);
      if (path.endsWith("/login/account")) return Response.json({ code: 0, data: { accessToken: "t" } });
      return Response.json({ code: 0, data: { total: 1, list: [{ id: "d1", stationId: "s1", isOnline: false }] } });
    }),
  );
  const { lipowerStationReading } = await import("@/lib/desk/telemetry/lipower.server");
  await expect(lipowerStationReading("s1")).rejects.toThrow("غير متصلة");
  expect(paths.some((p) => p.includes("energy/flow"))).toBe(false);
});

it("names LiPower stations as their own brand", async () => {
  const { stationBrand, brandLabel } = await import("@/lib/desk/telemetry/types");
  expect(stationBrand("lipower")).toBe("lipower");
  expect(brandLabel("lipower")).toBe("LiPower");
});
