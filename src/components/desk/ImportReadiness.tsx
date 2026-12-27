import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Minus, X } from "lucide-react";
import { checkImportReadiness } from "@/lib/desk/import-readiness.functions";
import type { ReadinessReport, ReadinessState } from "@/lib/desk/import-readiness";

const MARK: Record<ReadinessState, { icon: typeof Check; tone: string; text: string }> = {
  ok: { icon: Check, tone: "text-primary", text: "جاهز" },
  missing: { icon: X, tone: "text-destructive", text: "ناقص" },
  optional: { icon: Minus, tone: "text-muted-foreground", text: "اختياري" },
};

/** Administrator-only check that this deployment has everything SETUP.md lists; shows names, never values. */
export function ImportReadiness({ pw }: { pw: string }) {
  const check = useServerFn(checkImportReadiness);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<ReadinessReport | null>(null);
  const [error, setError] = useState("");

  const run = async () => {
    setBusy(true);
    setError("");
    try {
      setReport(await check({ data: { pw } }));
    } catch (e) {
      setReport(null);
      setError(e instanceof Error ? e.message : "تعذر الفحص");
    }
    setBusy(false);
  };

  return (
    <div className="space-y-2 border-t border-border pt-3">
      <button
        disabled={busy}
        onClick={run}
        className="w-full rounded-lg border border-border px-3 py-2 text-sm font-semibold disabled:opacity-50"
      >
        {busy ? "جارٍ الفحص..." : "فحص جاهزية الاستيراد"}
      </button>
      {error && <p className="text-sm text-destructive">{error}</p>}
      {report && (
        <div className="space-y-3" aria-live="polite">
          <p className={`text-sm font-bold ${report.ready ? "text-primary" : "text-destructive"}`}>
            {report.ready ? "المشروع كامل: لا ينقصه شيء." : `ينقص المشروع ${report.missing} بند.`}
          </p>
          {report.groups.map((group) => (
            <section key={group.title} className="space-y-1">
              <h3 className="text-xs font-bold text-muted-foreground">{group.title}</h3>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const mark = MARK[item.state];
                  const Icon = mark.icon;
                  return (
                    <li key={item.label} className="grid grid-cols-[auto_minmax(0,1fr)] items-start gap-2 text-sm">
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${mark.tone}`} aria-label={mark.text} />
                      <span className="min-w-0">
                        <span dir="auto" className="font-mono text-xs break-all">
                          {item.label}
                        </span>
                        <span className="block text-xs text-muted-foreground">{item.note}</span>
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
