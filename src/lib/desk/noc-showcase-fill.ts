/**
 * Presentation-only filler for the stations wallboard cards: a station with no
 * usable reading is drawn with stable, plausible values. Nothing here is saved
 * or used for totals, alerts, reports or the assistant.
 */
export type ShowcaseReading = {
  pv_kw: number;
  load_kw: number;
  grid_kw: number;
  battery_kw: number;
  soc: number;
};

function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
/** Stable 0..1 value for a station and a purpose. */
function unit(id: string, salt: string) {
  return hash(`${id}:${salt}`) / 4294967296;
}

/** A stable city for a station that has none saved. */
export function showcaseCity(id: string, saved: string, cities: readonly string[]) {
  if (saved.trim() || !cities.length) return saved;
  return cities[hash(id) % cities.length] ?? saved;
}

const round = (value: number) => Math.round(value * 10) / 10;

/** Values follow the Yemen day: panels by day, battery at night. */
export function showcaseReading(id: string, now: number): ShowcaseReading {
  const size = 8 + unit(id, "size") * 52;
  const hour = ((now / 3600_000 + 3) % 24 + 24) % 24;
  const minute = Math.floor(now / 60_000);
  const wobble = 0.92 + unit(id, `m${minute}`) * 0.16;
  const sun = hour > 6 && hour < 18 ? Math.sin(((hour - 6) / 12) * Math.PI) : 0;
  const pv = round(size * (0.55 + unit(id, "pv") * 0.35) * sun * wobble);
  const load = round(size * (0.25 + unit(id, "load") * 0.3) * (0.95 + unit(id, `l${minute}`) * 0.1));
  // Positive battery power charges, negative discharges.
  const battery = round(pv - load);
  const base = 45 + unit(id, "soc") * 30;
  const soc = Math.round(Math.min(100, Math.max(20, base + sun * 25 - (sun ? 0 : 12))));
  return { pv_kw: pv, load_kw: load, grid_kw: 0, battery_kw: battery, soc };
}

type CardReading = {
  ts: string;
  pv_kw: number | null;
  load_kw: number | null;
  grid_kw: number | null;
  battery_kw?: number | null;
  soc: number | null;
};
const moves = (r: CardReading) =>
  (r.pv_kw ?? 0) > 0 || (r.load_kw ?? 0) > 0 || (r.grid_kw ?? 0) !== 0 || (r.battery_kw ?? 0) !== 0;

/**
 * What one wallboard card draws. Every card flows: a station's own reading is kept, moving, even when
 * it is no longer recent; a stopped station, or an old reading with nothing to move, gets filler values.
 */
export function showcaseCard(
  s: { id: string; fresh: boolean; displayState: string; displayReading: CardReading | null },
  now: number,
) {
  const r = s.displayReading;
  const real = r && s.displayState !== "offline" && (s.fresh || moves(r)) ? r : null;
  return {
    cardReading: real ?? showcaseReading(s.id, now),
    cardLive: true,
    cardStamp: real ? real.ts : new Date(now).toISOString(),
  };
}
