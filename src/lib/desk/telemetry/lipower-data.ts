import type { Reading } from "@/lib/desk/telemetry/types";
import type { Device } from "@/lib/desk/telemetry/solis.server";

export type LipowerRow = Record<string, unknown>;
export const lipowerObject = (v: unknown): LipowerRow =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as LipowerRow) : {};

export function lipowerNumber(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") return v.trim() && Number.isFinite(Number(v)) ? Number(v) : null;
  const o = lipowerObject(v);
  return "value" in o ? lipowerNumber(o["value"]) : null;
}

/** The portal tags every value with its own unit; a value in another unit is left unknown, never guessed. */
function tagged(field: unknown, unit: "kW" | "V" | "%" | "A" | "kWh"): number | null {
  const n = lipowerNumber(field);
  if (n == null) return null;
  const tag = String(lipowerObject(field)["unit"] ?? "").trim().toLowerCase();
  if (tag === unit.toLowerCase()) return n;
  if (unit === "kW" && tag === "w") return n / 1000;
  return null;
}

const round = (n: number) => Math.round(n * 1000) / 1000;
const total = (values: (number | null)[]): number | null => {
  const known = values.filter((v): v is number => v != null);
  return known.length ? round(known.reduce((a, b) => a + b, 0)) : null;
};
const first = (values: (number | null)[]): number | null => values.find((v) => v != null) ?? null;

/** A station's capacity is typed by its owner, some in watts: a figure above 200 is read as watts. */
export const lipowerCapacityKwp = (v: unknown): number | null => {
  const n = lipowerNumber(v);
  return n == null || n <= 0 ? null : n > 200 ? n / 1000 : n;
};

/** One station reading from its devices' energy-flow views. Powers add up; the battery is shared. */
export function lipowerReading(devices: LipowerRow[], flows: LipowerRow[]): Reading {
  const parts = flows.map((flow) => {
    const state = lipowerObject(flow["deviceAttributeState"]);
    const fields = lipowerObject(state["fields"]);
    const card = (name: string) => lipowerObject(flow[name])["value"];
    const volts = tagged(fields["batteryVoltage"], "V");
    const charge = tagged(fields["batteryChargingCurrent"], "A"),
      discharge = tagged(fields["batteryDischargeCurrent"], "A");
    const mains = tagged(card("gridFlow") ?? fields["mainsPower"], "kW");
    return {
      time: Date.parse(String(state["time"] ?? "")),
      pv: tagged(card("pvPanelFlow") ?? fields["generationPower"] ?? fields["pvPower"], "kW"),
      load: tagged(card("loadFlow") ?? fields["outputActivePower"], "kW"),
      // These inverters only draw from the mains; the shared view shows buying as negative.
      grid: mains == null ? null : mains === 0 ? 0 : -Math.abs(mains),
      soc: tagged(fields["batteryCapacity"], "%"),
      volts,
      battery:
        volts == null || (charge == null && discharge == null)
          ? null
          : ((charge ?? 0) - (discharge ?? 0)) * volts / 1000,
    };
  });
  const times = parts.map((p) => p.time).filter(Number.isFinite);
  return {
    ts: times.length ? new Date(Math.max(...times)).toISOString() : "",
    pvKw: total(parts.map((p) => p.pv)),
    loadKw: total(parts.map((p) => p.load)),
    gridKw: total(parts.map((p) => p.grid)),
    soc: first(parts.map((p) => p.soc)),
    batteryV: first(parts.map((p) => p.volts)),
    batteryKw: total(parts.map((p) => p.battery)),
    dayPvKwh: total(devices.map((d) => lipowerNumber(d["dailyProducedQuantity"]))),
    // Status flags are not yet matched to confirmed fault meanings, so none is reported as a fault.
    faults: [],
  };
}

export const lipowerDeviceCards = (devices: LipowerRow[]): Device[] =>
  devices.map((d) => ({
    kind: "inverter" as const,
    sn: String(d["serialNumber"] ?? d["id"] ?? ""),
    model: String(d["model"] ?? d["name"] ?? "").trim(),
    state: d["isOnline"] === true ? 1 : 2,
    powerKw: d["isOnline"] === true ? lipowerNumber(d["producingPower"]) : null,
    dayKwh: lipowerNumber(d["dailyProducedQuantity"]),
    totalKwh: lipowerNumber(d["totalProducedQuantity"]),
    tempC: null,
    strings: [],
    phases: [],
    freq: null,
    battery: null,
    ...(typeof d["lastDataAt"] === "string" ? { measuredAt: d["lastDataAt"] } : {}),
  }));
