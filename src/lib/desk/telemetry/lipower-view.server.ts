import { deyeChartReadings, deyeOverview } from "@/lib/desk/telemetry/deye-display";
import { lipowerDeviceCards, lipowerNumber } from "@/lib/desk/telemetry/lipower-data";
import type { ChartPoint, Range } from "@/lib/desk/telemetry/solis.server";
import type { Reading } from "@/lib/desk/telemetry/types";

const ADEN = 3 * 3.6e6;
const sum = (values: (number | null)[]) => {
  const known = values.filter((v): v is number => v != null);
  return known.length ? Math.round(known.reduce((a, b) => a + b, 0) * 100) / 100 : null;
};

/** Called only after stationView verifies access. Live values when the station is connected, saved ones otherwise. */
export async function lipowerView(
  systemId: string,
  stationId: string,
  part: "overview" | "chart" | "devices" | "alarms",
  range: Range,
  date: string,
) {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const L = await import("@/lib/desk/telemetry/lipower.server");
  if (part === "devices")
    return { ok: true as const, devices: lipowerDeviceCards(await L.lipowerDevices(stationId)) };
  if (part === "alarms") {
    const { data, error } = await db
      .from("system_alerts")
      .select("kind, detail, opened_at, resolved_at")
      .eq("system_id", systemId)
      .order("opened_at", { ascending: false })
      .limit(100);
    if (error) throw new Error("تعذر تحميل التنبيهات");
    return {
      ok: true as const,
      alarms: (data ?? []).map((a) => ({
        code: a.kind,
        msg: a.detail,
        device: "",
        level: a.kind === "fault" ? 3 : 1,
        at: a.opened_at,
        open: a.resolved_at == null,
      })),
    };
  }
  if (part === "overview") {
    const [{ data: station }, devices] = await Promise.all([
      db.from("monitored_systems").select("customer_name").eq("id", systemId).single(),
      L.lipowerDevices(stationId).catch(() => []),
    ]);
    let reading: Reading | null = null,
      live = true;
    try {
      reading = await L.lipowerStationReading(stationId);
    } catch {
      live = false;
      const { data: latest } = await db
        .from("system_readings")
        .select("ts,pv_kw,load_kw,grid_kw,soc,battery_v,battery_kw,day_pv_kwh")
        .eq("system_id", systemId)
        .order("ts", { ascending: false })
        .limit(1)
        .maybeSingle();
      // A disconnected station keeps its last battery level and time; its powers are no longer current.
      if (latest)
        reading = {
          ts: latest.ts,
          pvKw: null,
          loadKw: null,
          gridKw: null,
          soc: latest.soc,
          batteryV: latest.battery_v,
          dayPvKwh: null,
          faults: [],
        };
    }
    const month = new Date(Date.now() + ADEN).toISOString().slice(0, 7);
    const { data: days } = await db
      .from("system_daily")
      .select("day,pv_kwh")
      .eq("system_id", systemId)
      .gte("day", `${month.slice(0, 4)}-01-01`);
    const o = deyeOverview(reading, { name: station?.customer_name ?? "", capacityKwp: null });
    return {
      ok: true as const,
      overview: {
        ...o,
        state: live ? o.state : 2,
        batteryKw: live ? (reading?.batteryKw ?? null) : null,
        updatedAt: reading?.ts || null,
        monthKwh: sum((days ?? []).filter((d) => d.day.startsWith(month)).map((d) => Number(d.pv_kwh))),
        totalKwh: sum(devices.map((d) => lipowerNumber(d["totalProducedQuantity"]))),
      },
    };
  }
  if (range === "day") {
    const from = Date.parse(`${date}T00:00:00Z`) - ADEN;
    const { data, error } = await db
      .from("system_readings")
      .select("ts,pv_kw,load_kw,grid_kw,soc,battery_kw")
      .eq("system_id", systemId)
      .gte("ts", new Date(from).toISOString())
      .lt("ts", new Date(from + 864e5).toISOString())
      .order("ts")
      .limit(500);
    if (error) throw new Error("تعذر تحميل قراءات اليوم");
    const rows = data ?? [];
    return {
      ok: true as const,
      chart: deyeChartReadings(rows).map((p, i) => ({ ...p, battery: rows[i]?.battery_kw ?? null })),
    };
  }
  // Longer ranges come from the daily totals this app has saved since the station was added.
  let query = db.from("system_daily").select("day,pv_kwh").eq("system_id", systemId).order("day").limit(1000);
  if (range !== "total") query = query.gte("day", `${date}-01`).lte("day", `${date}-12-31`.slice(0, 10));
  const { data, error } = await query;
  if (error) throw new Error("تعذر تحميل إنتاج الأيام");
  const size = range === "month" ? 10 : range === "year" ? 7 : 4;
  const groups = new Map<string, number>();
  for (const d of (data ?? []).filter((d) => range === "total" || d.day.startsWith(date)))
    groups.set(d.day.slice(0, size), (groups.get(d.day.slice(0, size)) ?? 0) + Number(d.pv_kwh));
  const chart: ChartPoint[] = [...groups].map(([t, pv]) => ({
    t,
    pv: Math.round(pv * 100) / 100,
    load: null,
    grid: null,
    battery: null,
    soc: null,
  }));
  return { ok: true as const, chart };
}
