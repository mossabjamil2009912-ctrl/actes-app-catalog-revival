import { useState } from "react";
import { HoursPicker } from "@/components/desk/HoursPicker";
import { CustomerQuestionVoice } from "@/components/desk/CustomerQuestionVoice";
import { customerQuote, type QuoteContext, type QuoteResult, type QuoteState, type AnswerValue } from "@/lib/desk/customer-quote-engine";
import { operatingHoursCount, type HourPeriod, type KwhUnit } from "@/lib/desk/load-hours";

/** Presentation-only merge: the shared engine still receives unit and value separately. */
export function CustomerConsumptionStep({ result, context, onComplete }: {
  result: QuoteResult;
  context: QuoteContext;
  onComplete: (state: QuoteState) => void;
}) {
  const savedUnit = result.state.answers.find((a) => a.step === "unit")?.value;
  const [unit, setUnit] = useState<KwhUnit>(savedUnit === "day" || savedUnit === "hour" ? savedUnit : "month");
  const [value, setValue] = useState("");
  const [periods, setPeriods] = useState<HourPeriod[]>([{ from: 8, to: 22 }]);
  const [error, setError] = useState("");
  const unitIndex = result.state.answers.findIndex((a) => a.step === "unit");
  const base = { answers: unitIndex < 0 ? result.state.answers : result.state.answers.slice(0, unitIndex) };
  const pending = customerQuote({ state: base, action: "refresh" }, context);
  const input = pending.step.id === "unit"
    ? customerQuote({ state: pending.state, action: "answer", value: unit }, context)
    : pending;
  const hourly = unit === "hour";
  const valid = hourly
    ? periods.every((p) => (p.kw ?? 0) > 0 && operatingHoursCount([p]) > 0)
    : Number(value) > 0;
  return <form className="flex flex-col gap-3" onSubmit={(event) => {
    event.preventDefault();
    if (!valid) return;
    const first = periods[0];
    if (!first) return;
    const answer: AnswerValue = hourly ? {
      from: first.from, to: first.to, kw: first.kw ?? 0,
      periods: periods.slice(1).map((p) => `${p.from}-${p.to}-${p.kw ?? 0}`).join(","),
    } : Number(value);
    const next = customerQuote({ state: input.state, action: "answer", value: answer }, context);
    if (next.error) setError(next.error);
    else onComplete(next.state);
  }}>
    <div className="grid grid-cols-3 gap-2">
      {pending.step.options.map((option) => <button key={option.id} type="button"
        aria-pressed={unit === option.id} disabled={option.disabled}
        onClick={() => {
          if (option.id === "month" || option.id === "day" || option.id === "hour") {
            setUnit(option.id); setError("");
          }
        }}
        className={`rounded-lg border px-2 py-2 text-xs font-bold ${unit === option.id ? "border-primary bg-primary/10 text-primary" : "bg-card"}`}>
        {option.label}
      </button>)}
    </div>
    <CustomerQuestionVoice question={input.step.title} options={pending.step.options.filter((o) => !o.disabled).map((o) => o.label)} />
    <div className="text-sm font-bold">{input.step.title}</div>
    {hourly ? <HoursPicker withLoads periods={periods} onChange={setPeriods} /> : <input
      aria-label={input.step.title} inputMode="decimal" value={value}
      onChange={(event) => setValue(event.target.value.replace(/[^\d.]/g, ""))}
      placeholder={unit === "month" ? "الاستهلاك الشهري (كيلووات)" : "الاستهلاك اليومي (كيلووات)"}
      className="h-14 w-full rounded-lg border bg-card px-3 text-center text-base" />}
    <button type="submit" disabled={!valid}
      className="h-12 rounded-lg bg-primary text-sm font-bold text-primary-foreground disabled:opacity-50">
      متابعة
    </button>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
  </form>;
}