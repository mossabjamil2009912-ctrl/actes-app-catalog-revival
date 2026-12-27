import { Battery, Fuel, Home, Sun, UtilityPole, Zap, type LucideIcon } from "lucide-react";
import type { StationOverview } from "@/lib/desk/telemetry/solis.server";
import { useCloudLanguage } from "@/components/desk/CloudLanguage";
import { stationValue } from "@/components/desk/monitoring/station/station-units";
import { flowDirection } from "@/components/desk/monitoring/station/station-utils";
import actesMark from "@/assets/desk/actes-flow-wordmark.png.asset.json";

type Key = "solar" | "grid" | "load" | "battery" | "gen";
type Node = {
  key: Key;
  x: number;
  y: number;
  r: number;
  label: string;
  value: number | null;
  Icon: LucideIcon;
  /** Drawn from the source towards the consumer; a -1 direction runs it backwards. */
  path: string;
  note?: string | undefined;
};

/**
 * The monitoring screen's flow layout (panels above, grid and loads beside,
 * battery below the inverter) drawn as large circles. Measured values only.
 */
export function CloudStationFlow({ o, paused }: { o: StationOverview; paused: boolean }) {
  const { tr, direction } = useCloudLanguage();
  const batteryDir = flowDirection("battery", o.batteryKw);
  const gridDir = flowDirection("grid", o.gridKw);
  const soc = o.soc != null && Number.isFinite(o.soc) ? Math.min(100, Math.max(0, o.soc)) : null;
  const nodes: Node[] = [
    { key: "solar", x: 260, y: 96, r: 86, label: tr("الألواح"), value: o.powerKw, Icon: Sun, path: "M260 182V256" },
    {
      key: "grid", x: 84, y: 318, r: 76, label: tr("الشبكة"), value: o.gridKw, Icon: UtilityPole, path: "M160 318H198",
      note: gridDir === 0 ? undefined : tr(gridDir === 1 ? "شراء من الشبكة" : "تصدير للشبكة"),
    },
    { key: "load", x: 436, y: 318, r: 76, label: tr("الأحمال"), value: o.loadKw, Icon: Home, path: "M322 318H360" },
    {
      key: "battery", x: 260, y: 548, r: 86, label: tr("البطارية"), value: o.batteryKw, Icon: Battery, path: "M260 380V462",
      note: batteryDir === 0 ? undefined : tr(batteryDir === 1 ? "شحن" : "تفريغ"),
    },
    ...(o.genKw != null && Number.isFinite(o.genKw)
      ? [{ key: "gen" as const, x: 84, y: 560, r: 62, label: tr("المولد"), value: o.genKw, Icon: Fuel, path: "M84 498V448Q84 428 104 428H196Q216 428 216 408V362" }]
      : []),
  ];
  return (
    <svg
      viewBox="0 0 520 644"
      role="img"
      aria-label={tr("مخطط تدفق طاقة المحطة")}
      className={`cloud-station-flow cloud-circular-scene${paused ? " is-paused" : ""}`}
    >
      {nodes.map((n) => {
        const dir = flowDirection(n.key, n.value);
        const color = dir === 0 ? "var(--muted-foreground)" : `var(--flow-${n.key})`;
        return (
          <g key={n.key} data-station-flow={n.key} data-direction={dir} style={{ color }}>
            <path className="cloud-station-cable" d={n.path} />
            {dir !== 0 && (
              <path
                className="cloud-flow-dashes cloud-station-current"
                d={n.path}
                style={{ animationDirection: dir === -1 ? "reverse" : "normal" }}
              />
            )}
          </g>
        );
      })}
      {nodes.map((n) => {
        const dir = flowDirection(n.key, n.value);
        const color = dir === 0 ? "var(--muted-foreground)" : `var(--flow-${n.key})`;
        const value = stationValue(n.value == null ? null : Math.abs(n.value), "kW");
        const ring = 2 * Math.PI * (n.r - 7);
        const box = n.r * 1.36;
        return (
          <g key={n.key} className={`cloud-station-node${dir === 0 ? "" : " is-active"}`} style={{ color }}>
            {dir !== 0 && <circle className="cloud-station-halo" cx={n.x} cy={n.y} r={n.r + 7} />}
            <circle className="cloud-station-disc" cx={n.x} cy={n.y} r={n.r} />
            {n.key === "battery" && soc != null && (
              <circle
                className="cloud-station-soc"
                cx={n.x}
                cy={n.y}
                r={n.r - 7}
                strokeDasharray={`${(ring * soc) / 100} ${ring}`}
                transform={`rotate(-90 ${n.x} ${n.y})`}
              />
            )}
            <foreignObject x={n.x - box / 2 - 6} y={n.y - box / 2 - 4} width={box + 12} height={box + 8}>
              <div className={`cloud-station-reading${n.r < 70 ? " is-small" : ""}`} dir={direction}>
                <n.Icon aria-hidden="true" strokeWidth={1.6} />
                <span>{n.label}</span>
                <p dir="ltr">
                  <b>{value.v}</b>
                  {value.u && <small>{value.u}</small>}
                </p>
                {n.key === "battery" && soc != null ? (
                  <em dir="ltr">{`${Math.round(soc)}%${n.note ? ` · ${n.note}` : ""}`}</em>
                ) : (
                  n.note && <em>{n.note}</em>
                )}
              </div>
            </foreignObject>
          </g>
        );
      })}
      <circle className="cloud-station-inverter" cx="260" cy="318" r="62" />
      <foreignObject x="206" y="270" width="108" height="96">
        <div className="cloud-circle-reading cloud-circle-inverter">
          <Zap size={34} strokeWidth={1.5} />
          <img src={actesMark.url} alt="ACTES" width={84} height={25} className="cloud-circle-inverter-mark" />
        </div>
      </foreignObject>
    </svg>
  );
}
