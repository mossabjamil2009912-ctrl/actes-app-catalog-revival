import type { Reading } from "@/lib/desk/telemetry/types";
import type { Device } from "@/lib/desk/telemetry/solis.server";

export type SunsynkRow = Record<string, unknown>;
export const sunsynkObject = (v: unknown): SunsynkRow =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as SunsynkRow) : {};

export function sunsynkNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return v.trim() && Number.isFinite(Number(v)) ? Number(v) : null;
  return null;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const total = (values: (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v != null);
  return known.length ? round(known.reduce((a, b) => a + b, 0)) : null;
};
const first = (values: (number | null)[]): number | null => values.find((v) => v != null) ?? null;
const kw = (watts: unknown): number | null => {
  const n = sunsynkNumber(watts);
  return n == null ? null : n / 1000;
};

/** The portal sends a size and two arrows; a size whose arrow is missing is left unknown, never guessed. */
function directed(watts: unknown, plus: unknown, minus: unknown): number | null {
  const size = kw(watts);
  if (size == null) return null;
  if (size === 0) return 0;
  if (plus === true && minus !== true) return Math.abs(size);
  if (minus === true && plus !== true) return -Math.abs(size);
  return null;
}

/** An inverter counts as connected while the portal's own last-update time is recent. */
export const SUNSYNK_FRESH_MS = 30 * 60_000;
export const sunsynkUpdatedAt = (inverter: SunsynkRow): number => Date.parse(String(inverter["updateAt"] ?? ""));
export const sunsynkConnected = (inverter: SunsynkRow, now: number): boolean => {
  const at = sunsynkUpdatedAt(inverter);
  return Number.isFinite(at) && now - at < SUNSYNK_FRESH_MS;
};

/**
 * One station reading from its inverters: the account list (time, today's production), each inverter's
 * energy-flow view (watts) and battery view (volts). Powers add up; the battery is shared.
 */
export function sunsynkReading(inverters: SunsynkRow[], flows: SunsynkRow[], batteries: SunsynkRow[]): Reading {
  const times = inverters.map(sunsynkUpdatedAt).filter(Number.isFinite);
  // A battery always reports a voltage; without one the level sent is a placeholder zero.
  const volts = first(batteries.map((b) => sunsynkNumber(b["voltage"])).map((v) => (v != null && v > 0 ? v : null)));
  return {
    ts: times.length ? new Date(Math.max(...times)).toISOString() : "",
    pvKw: total(flows.map((f) => kw(f["pvPower"]))),
    loadKw: total(flows.map((f) => kw(f["loadOrEpsPower"]))),
    // The shared view shows selling to the grid as positive and buying as negative.
    gridKw: total(flows.map((f) => directed(f["gridOrMeterPower"], f["toGrid"], f["gridTo"]))),
    soc: volts == null ? null : first(flows.map((f) => sunsynkNumber(f["soc"]))),
    batteryV: volts,
    // Positive while charging, negative while discharging.
    batteryKw: volts == null ? null : total(flows.map((f) => directed(f["battPower"], f["toBat"], f["batTo"]))),
    dayPvKwh: total(inverters.map((i) => sunsynkNumber(i["etoday"]))),
    // Status codes are not yet matched to confirmed fault meanings, so none is reported as a fault.
    faults: [],
  };
}

export const sunsynkDeviceCards = (inverters: SunsynkRow[], now: number): Device[] =>
  inverters.map((i) => {
    const on = sunsynkConnected(i, now);
    return {
      kind: "inverter" as const,
      sn: String(i["sn"] ?? ""),
      model: String(i["model"] || i["alias"] || "").trim(),
      state: on ? 1 : 2,
      powerKw: on ? kw(i["pac"]) : null,
      dayKwh: sunsynkNumber(i["etoday"]),
      totalKwh: sunsynkNumber(i["etotal"]),
      tempC: null,
      strings: [],
      phases: [],
      freq: null,
      battery: null,
      ...(typeof i["updateAt"] === "string" ? { measuredAt: i["updateAt"] } : {}),
    };
  });
