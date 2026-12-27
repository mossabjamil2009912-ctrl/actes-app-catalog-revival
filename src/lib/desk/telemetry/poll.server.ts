import type { Brand, Reading } from "@/lib/desk/telemetry/types";
import {
  activeAlerts,
  ALERT_LABELS,
  EMPTY_SOC,
  hasTelemetryMeasurement,
  type AlertKind,
} from "@/lib/desk/telemetry/alerts";
import { before, runUntil } from "@/lib/desk/telemetry/poll-pool";

export async function readSystem(
  brand: Brand,
  stationId: string,
  serial: string,
): Promise<Reading> {
  if (brand === "huawei")
    return (await import("@/lib/desk/telemetry/huawei.server")).huaweiReading(stationId);
  if (brand === "solis") {
    const m = await import("@/lib/desk/telemetry/solis.server");
    return serial ? m.solisReading(serial) : m.solisStationReading(stationId);
  }
  if (brand === "sunsynk")
    return (await import("@/lib/desk/telemetry/sunsynk.server")).sunsynkStationReading(stationId);
  if (brand === "lipower")
    return (await import("@/lib/desk/telemetry/lipower.server")).lipowerStationReading(stationId);
  return (await import("@/lib/desk/telemetry/deye.server")).deyeReading(stationId);
}

const yemenDay = (iso: string) => new Date(Date.parse(iso) + 3 * 3.6e6).toISOString().slice(0, 10);

const SYNC_BRANDS = ["solis", "deye", "lipower", "sunsynk"] as const;
const SYNC_EVERY_MS = 30 * 60_000;
/** Huawei is an ordinary portal account: one sign-in serves every station, at most this often. */
const HUAWEI_EVERY_MS = 5 * 60_000;
/** After Huawei asks for a verification code nothing signs in again for this long. */
const HUAWEI_CHALLENGE_WAIT_MS = 6 * 3_600_000;

/**
 * Poll the least recently polled stations, store readings + daily summary, then open/resolve alerts.
 * The scheduler stops waiting after five seconds, so a scheduled run works on a short budget and the
 * next run continues with the stations it did not reach; a staff refresh from a browser may run longer.
 */
export async function pollAll(manual = false) {
  const started = Date.now();
  const budget = manual ? 20_000 : 2_800;
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  // An interrupted run cannot release its reservation, so it only outlives the budget briefly.
  const lockUntil = new Date(started + budget + 12_000).toISOString();
  const { data: reserved, error: reservationError } = await db.rpc("claim_telemetry_poll", {
    p_manual: manual,
    p_lock_until: lockUntil,
  });
  if (reservationError) throw new Error("تعذر حجز دورة تحديث المحطات");
  if (!reserved) return { systems: 0, ok: 0, failed: 0, skipped: true as const };
  try {
    return await pollReserved(started + budget, manual ? 300 : 60);
  } finally {
    const { error } = await db.rpc("release_telemetry_poll", { p_lock_until: lockUntil });
    if (error) console.error("telemetry reservation release failed");
  }
}

/** Looks for new account stations for one company at a time, each at most every half hour. */
async function syncOneBrand(deadline: number) {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const { data } = await db
    .from("telemetry_request_state")
    .select("key,next_allowed_at")
    .in(
      "key",
      SYNC_BRANDS.map((b) => `sync:${b}`),
    );
  const waits = new Map((data ?? []).map((r) => [r.key, Date.parse(r.next_allowed_at)]));
  const brand = SYNC_BRANDS.find((b) => !((waits.get(`sync:${b}`) ?? 0) > Date.now()));
  if (!brand) return;
  await db.from("telemetry_request_state").upsert({
    key: `sync:${brand}`,
    next_allowed_at: new Date(Date.now() + SYNC_EVERY_MS).toISOString(),
  });
  const { syncAccountStations } = await import("@/lib/desk/telemetry/station-sync.server");
  await before(syncAccountStations(brand), deadline);
}

/** Reads every Huawei station from one sign-in, when its turn has come; returns how many were read. */
async function pollHuawei(deadline: number): Promise<{ ok: number; failed: number }> {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const key = "poll:huawei";
  const { data: gate } = await db
    .from("telemetry_request_state")
    .select("next_allowed_at")
    .eq("key", key)
    .maybeSingle();
  if (gate && Date.parse(gate.next_allowed_at) > Date.now()) return { ok: 0, failed: 0 };
  const { data: systems } = await db
    .from("monitored_systems")
    .select("*")
    .eq("active", true)
    .eq("brand", "huawei")
    .order("polled_at", { ascending: true, nullsFirst: true })
    .order("id");
  const rows = systems ?? [];
  if (!rows.length) return { ok: 0, failed: 0 };
  const wait = (ms: number) =>
    db
      .from("telemetry_request_state")
      .upsert({ key, next_allowed_at: new Date(Date.now() + ms).toISOString() });
  // Reserved before signing in, so a failed attempt is never repeated on the next minute.
  await wait(HUAWEI_EVERY_MS);
  const { HuaweiClient, HuaweiChallengeError } = await import("@/lib/desk/telemetry/huawei.server");
  const client = new HuaweiClient();
  let down: string | null = null;
  let stations = new Map<string, Awaited<ReturnType<typeof client.stations>>[number]>();
  try {
    await before(client.login(), deadline + 600);
    stations = new Map((await before(client.stations(), deadline + 600)).map((s) => [s.id, s]));
  } catch (e) {
    if (e instanceof HuaweiChallengeError) await wait(HUAWEI_CHALLENGE_WAIT_MS);
    down = e instanceof Error ? e.message : "تعذر اتصال هواوي";
    console.error("huawei account", down);
  }
  let ok = 0,
    failed = 0;
  const readAt = new Date().toISOString();
  await runUntil(
    rows,
    async (s) => {
      try {
        const read = () => {
          const station = stations.get(s.station_id);
          if (!station) throw new Error("المحطة غير موجودة في حساب هواوي");
          return client.stationReading(station, readAt);
        };
        if (await pollOne(s, deadline + 600, down, read)) ok++;
        else failed++;
      } catch (e) {
        failed++;
        console.error("telemetry", s.id, e instanceof Error ? e.message : e);
      }
    },
    deadline,
  );
  return { ok, failed };
}

async function pollReserved(deadline: number, limit: number) {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  await syncOneBrand(deadline).catch((e) =>
    console.error("station sync", e instanceof Error ? e.message : e),
  );
  const huawei = await pollHuawei(deadline).catch((e) => {
    console.error("huawei poll", e instanceof Error ? e.message : e);
    return { ok: 0, failed: 0 };
  });
  const { data: systems } = await db
    .from("monitored_systems")
    .select("*")
    .eq("active", true)
    .neq("brand", "huawei") // Read together from one sign-in by pollHuawei, never once per station.
    .order("polled_at", { ascending: true, nullsFirst: true })
    .order("id")
    .limit(limit);
  const rows = systems ?? [];
  // One account list serves every LiPower station of the run; it also signs in once, not per station.
  // An account that cannot be reached is asked once per run, not once per station.
  const down = new Map<string, string>();
  if (rows.some((s) => s.brand === "lipower") && Date.now() < deadline)
    try {
      const { lipowerAccountDevices } = await import("@/lib/desk/telemetry/lipower.server");
      await before(lipowerAccountDevices(), deadline + 600);
    } catch (e) {
      down.set("lipower", e instanceof Error ? e.message : "تعذر اتصال Solar of Things");
      console.error("lipower devices", down.get("lipower"));
    }
  if (rows.some((s) => s.brand === "sunsynk") && Date.now() < deadline)
    try {
      const { sunsynkAccountInverters } = await import("@/lib/desk/telemetry/sunsynk.server");
      await before(sunsynkAccountInverters(), deadline + 600);
    } catch (e) {
      down.set("sunsynk", e instanceof Error ? e.message : "تعذر اتصال Sunsynk Connect");
      console.error("sunsynk inverters", down.get("sunsynk"));
    }
  let ok = huawei.ok,
    failed = huawei.failed;
  const reached = await runUntil(
    rows,
    async (s) => {
      try {
        if (await pollOne(s, deadline + 600, down.get(s.brand) ?? null)) ok++;
        else failed++;
      } catch (e) {
        failed++;
        console.error("telemetry", s.id, e instanceof Error ? e.message : e);
      }
    },
    deadline,
  );
  if (Date.now() < deadline)
    await db
      .from("system_readings")
      .delete()
      .lt("ts", new Date(Date.now() - 90 * 864e5).toISOString());
  const { deliverStationSms } = await import("@/lib/desk/telemetry/customer-sms.server");
  const sms = await deliverStationSms(deadline + 900);
  return { systems: reached, ok, failed, sms };
}

type SystemRow = Sys & {
  brand: string;
  station_id: string;
  serial: string;
  last_seen_at: string | null;
  expected_daily_kwh: number | null;
};

/** Reads one station and stores the result; true when a dated reading arrived. */
async function pollOne(
  s: SystemRow,
  readBy: number,
  accountDown: string | null,
  read_?: () => Promise<Reading>,
): Promise<boolean> {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const now = new Date().toISOString();
  // Marked before reading, so a station that stalls a run still gives the others their turn.
  await db.from("monitored_systems").update({ polled_at: now }).eq("id", s.id);
  let faults: string[] = [];
  let lastSeen = s.last_seen_at;
  let loadKw: number | null = null;
  let read = false;
  try {
    if (accountDown) throw new Error(accountDown);
    const r = await before(
      read_ ? Promise.resolve().then(read_) : readSystem(s.brand as Brand, s.station_id, s.serial),
      readBy,
    );
    if (
      !hasTelemetryMeasurement(r.pvKw, r.loadKw, r.gridKw, r.soc, r.batteryV, r.dayPvKwh) ||
      !Number.isFinite(Date.parse(r.ts))
    )
      throw new Error("لم تصل قراءات فعلية مؤرخة للمحطة");
    faults = r.faults;
    lastSeen = r.ts;
    loadKw = r.loadKw;
    read = true;
    await db.from("system_readings").upsert(
      {
        system_id: s.id,
        ts: r.ts,
        pv_kw: r.pvKw,
        load_kw: r.loadKw,
        grid_kw: r.gridKw,
        soc: r.soc,
        battery_v: r.batteryV,
        battery_kw: r.batteryKw ?? null,
        day_pv_kwh: r.dayPvKwh,
        fault_codes: r.faults,
      },
      { onConflict: "system_id,ts" },
    );
    await db.from("monitored_systems").update({ last_seen_at: r.ts }).eq("id", s.id);
    const day = yemenDay(r.ts);
    const { data: prev } = await db
      .from("system_daily")
      .select("pv_kwh, empty_at")
      .eq("system_id", s.id)
      .eq("day", day)
      .maybeSingle();
    const pv = r.dayPvKwh;
    const hour = (new Date(r.ts).getUTCHours() + 3) % 24;
    const empty =
      prev?.empty_at ?? (r.soc != null && r.soc <= EMPTY_SOC && hour >= 17 ? r.ts : null);
    if (pv != null)
      await db.from("system_daily").upsert(
        {
          system_id: s.id,
          day,
          pv_kwh: pv,
          expected_kwh: s.expected_daily_kwh,
          empty_at: empty,
        },
        { onConflict: "system_id,day" },
      );
  } catch (e) {
    const { data: latest } = await db
      .from("system_readings")
      .select("fault_codes,load_kw,ts")
      .eq("system_id", s.id)
      .order("ts", { ascending: false })
      .limit(1)
      .maybeSingle();
    faults = latest?.fault_codes ?? [];
    loadKw = latest?.load_kw ?? null;
    lastSeen = latest?.ts ?? lastSeen;
    console.error("telemetry", s.id, e instanceof Error ? e.message : e);
  }
  const { data: days } = await db
    .from("system_daily")
    .select("pv_kwh, expected_kwh, empty_at, day")
    .eq("system_id", s.id)
    .lt("day", yemenDay(now))
    .order("day", { ascending: false })
    .limit(5);
  const want = activeAlerts({
    now: new Date().toISOString(),
    lastSeen,
    loadKw,
    faults,
    days: (days ?? []).map((d) => ({
      pvKwh: Number(d.pv_kwh),
      expectedKwh: d.expected_kwh == null ? null : Number(d.expected_kwh),
      emptyAt: d.empty_at,
    })),
  });
  await syncAlerts(s, want);
  return read;
}

type Sys = {
  id: string;
  customer_phone: string;
  customer_name: string;
  sms_alerts: boolean;
  weekly_report: boolean;
};
async function syncAlerts(s: Sys, want: Map<AlertKind, string>) {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const { data: open } = await db
    .from("system_alerts")
    .select("id, kind")
    .eq("system_id", s.id)
    .is("resolved_at", null);
  const { queueCriticalSms } = await import("@/lib/desk/telemetry/customer-sms.server");
  for (const a of open ?? [])
    if (!want.has(a.kind as AlertKind))
      await db
        .from("system_alerts")
        .update({ resolved_at: new Date().toISOString() })
        .eq("id", a.id);
  for (const [kind, detail] of want) {
    const existing = open?.find((a) => a.kind === kind);
    if (existing) {
      await queueCriticalSms(s, kind, existing.id);
      await db
        .from("system_alerts")
        .update({ detail })
        .eq("system_id", s.id)
        .eq("kind", kind)
        .is("resolved_at", null);
      continue;
    }
    const { data: inserted, error } = await db
      .from("system_alerts")
      .insert({ system_id: s.id, kind, detail })
      .select("id")
      .single();
    if (error || !inserted) continue;
    await queueCriticalSms(s, kind, inserted.id);
    if (kind === "fault") await notifyCustomer(s, kind, detail);
  }
}

/** Fault/cleaning alerts reach the customer as a support message + push, and faults open a ticket. */
async function notifyCustomer(s: Sys, kind: AlertKind, detail: string) {
  const { supabaseAdmin: db } = await import("@/lib/desk/db.server");
  const { storedPhone } = await import("@/lib/desk/support-channel");
  const { normalizeYemeniPhone } = await import("@/lib/desk/study-sms");
  if (!normalizeYemeniPhone(s.customer_phone)) return;
  const phone = storedPhone(s.customer_phone);
  const text = `تنبيه منظومتك: ${ALERT_LABELS[kind]} (${detail}). فريق أكتس سيتواصل معك.`;
  let { data: c } = await db.from("customers").select("id").eq("phone", phone).maybeSingle();
  if (!c)
    c = (
      await db
        .from("customers")
        .insert({
          phone,
          name: s.customer_name || null,
          last_message: text,
          last_at: new Date().toISOString(),
        })
        .select("id")
        .single()
    ).data;
  if (!c) return;
  await db.from("messages").insert({ customer_id: c.id, direction: "agent", kind: "text", text });
  if (kind === "fault")
    await db.from("support_tickets").insert({
      phone,
      customer_id: c.id,
      name: s.customer_name || null,
      issue_type: "تنبيه مراقبة المنظومة",
      description: `${ALERT_LABELS[kind]}: ${detail}`,
    });
  try {
    const { pushSupportReply } = await import("@/lib/desk/customer-push.server");
    await pushSupportReply(phone, text);
  } catch {
    /* push is best effort */
  }
}
