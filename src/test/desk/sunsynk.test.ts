import { constants, generateKeyPairSync, privateDecrypt } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import { sunsynkReading } from "@/lib/desk/telemetry/sunsynk-data";

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetModules();
  vi.useRealTimers();
});

const keys = () => generateKeyPairSync("rsa", { modulusLength: 2048 });
const publicText = (k: ReturnType<typeof keys>) =>
  k.publicKey.export({ type: "spki", format: "der" }).toString("base64");

it("reads a station in kW from the portal's watts and takes each direction from its arrow", () => {
  const r = sunsynkReading(
    [
      { sn: "a", etoday: 6.5, updateAt: "2026-01-02T09:00:00Z" },
      { sn: "b", etoday: "3.5", updateAt: "2026-01-02T09:04:00Z" },
    ],
    [
      { pvPower: 3000, loadOrEpsPower: 1200, gridOrMeterPower: 400, gridTo: true, toGrid: false, battPower: 900, toBat: true, batTo: false, soc: 74 },
      { pvPower: 1000, loadOrEpsPower: 300, gridOrMeterPower: 0, battPower: 500, toBat: false, batTo: true, soc: 74 },
    ],
    [{ voltage: "53.3" }, {}],
  );
  expect(r).toEqual({
    ts: "2026-01-02T09:04:00.000Z",
    pvKw: 4,
    loadKw: 1.5,
    gridKw: -0.4,
    soc: 74,
    batteryV: 53.3,
    batteryKw: 0.4,
    dayPvKwh: 10,
    faults: [],
  });
});

it("reports no battery level for a station without a battery and no direction it was not given", () => {
  const r = sunsynkReading(
    [{ sn: "a", updateAt: "2026-01-02T09:00:00Z" }],
    [{ pvPower: 2000, gridOrMeterPower: 700, battPower: 0, soc: 0 }],
    [{ voltage: "0.0", soc: "0.0" }],
  );
  expect(r.soc).toBeNull();
  expect(r.batteryV).toBeNull();
  expect(r.batteryKw).toBeNull();
  expect(r.gridKw).toBeNull();
  expect(r.pvKw).toBe(2);
});

it("seals the password with the portal's key so only the portal can open it", async () => {
  const k = keys();
  const { sealForSunsynk } = await import("@/lib/desk/telemetry/sunsynk.server");
  const sealed = Buffer.from(await sealForSunsynk(publicText(k), "test-password"), "base64");
  expect(sealed.length).toBe(256);
  const block = privateDecrypt({ key: k.privateKey, padding: constants.RSA_NO_PADDING }, sealed);
  expect([block[0], block[1]]).toEqual([0, 2]);
  const start = block.indexOf(0, 2);
  expect(start).toBeGreaterThanOrEqual(10);
  expect(block.subarray(start + 1).toString()).toBe("test-password");
});

it("submits the credentials once, sealed, and does not retry a rejected sign-in", async () => {
  vi.stubEnv("SUNSYNK_USERNAME", "trial@example.com");
  vi.stubEnv("SUNSYNK_PASSWORD", "test-password");
  const k = keys();
  const paths: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL, init?: RequestInit) => {
      const path = new URL(String(url)).pathname;
      paths.push(path);
      expect(String(init?.body ?? "")).not.toContain("test-password");
      if (path === "/anonymous/publicKey") return Response.json({ success: true, data: publicText(k) });
      return Response.json({ success: false, code: 102, msg: "Invalid username or password", data: null });
    }),
  );
  const { sunsynkStations } = await import("@/lib/desk/telemetry/sunsynk.server");
  await expect(sunsynkStations()).rejects.toThrow("رفض Sunsynk Connect الدخول");
  expect(paths).toEqual(["/anonymous/publicKey", "/oauth/token/new"]);
});

it("does not ask a disconnected station for live values", async () => {
  vi.stubEnv("SUNSYNK_USERNAME", "trial@example.com");
  vi.stubEnv("SUNSYNK_PASSWORD", "test-password");
  const k = keys();
  const paths: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const path = new URL(String(url)).pathname;
      paths.push(path);
      if (path === "/anonymous/publicKey") return Response.json({ success: true, data: publicText(k) });
      if (path === "/oauth/token/new")
        return Response.json({ success: true, data: { access_token: "t", expires_in: 3600 } });
      return Response.json({
        success: true,
        data: { total: 1, infos: [{ sn: "i1", plant: { id: 77 }, updateAt: "2020-01-01T00:00:00Z" }] },
      });
    }),
  );
  const { sunsynkStationReading } = await import("@/lib/desk/telemetry/sunsynk.server");
  await expect(sunsynkStationReading("77")).rejects.toThrow("غير متصلة");
  expect(paths.some((p) => p.endsWith("/flow"))).toBe(false);
});

it("reads a connected station through its inverter's flow and battery views", async () => {
  vi.stubEnv("SUNSYNK_USERNAME", "trial@example.com");
  vi.stubEnv("SUNSYNK_PASSWORD", "test-password");
  const k = keys();
  const now = new Date().toISOString();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string | URL) => {
      const path = new URL(String(url)).pathname;
      if (path === "/anonymous/publicKey") return Response.json({ success: true, data: publicText(k) });
      if (path === "/oauth/token/new")
        return Response.json({ success: true, data: { access_token: "t", expires_in: 3600 } });
      if (path === "/api/v1/inverters")
        return Response.json({
          success: true,
          data: { total: 1, infos: [{ sn: "i1", plant: { id: 77 }, etoday: 12.4, updateAt: now }] },
        });
      if (path === "/api/v1/inverter/i1/flow")
        return Response.json({
          success: true,
          data: { pvPower: 2500, loadOrEpsPower: 800, gridOrMeterPower: 0, battPower: 1700, toBat: true, soc: 61 },
        });
      return Response.json({ success: true, data: { voltage: "52.8" } });
    }),
  );
  const { sunsynkStationReading } = await import("@/lib/desk/telemetry/sunsynk.server");
  await expect(sunsynkStationReading("77")).resolves.toMatchObject({
    pvKw: 2.5,
    loadKw: 0.8,
    gridKw: 0,
    batteryKw: 1.7,
    soc: 61,
    batteryV: 52.8,
    dayPvKwh: 12.4,
  });
});

it("names Sunsynk stations as their own brand", async () => {
  const { stationBrand, brandLabel } = await import("@/lib/desk/telemetry/types");
  expect(stationBrand("sunsynk")).toBe("sunsynk");
  expect(brandLabel("sunsynk")).toBe("Sunsynk");
});
