import { useState } from "react";
import { X, Minus, Plus, Trash2 } from "lucide-react";
import { specFromLines, reportCategory, type ReportLine } from "@/lib/desk/report-spec";
import { itemsFromLines } from "@/lib/desk/report-items";
import { sldData } from "@/lib/desk/sld-data";
import { customStringPlan, editedSystemLines, pvConnectionsSchema, type PvConnection } from "@/lib/desk/system-edit";
import { useBackLayer } from "@/lib/desk/use-back-layer";
import { CustomerQuestionVoice } from "@/components/desk/CustomerQuestionVoice";

export function SystemEditor({ lines, availableLines = [], mode = "items", registerBack = true, editPrices = true, stringsApplyLabel = "عرض المخطط", onClose, onApply }: {
  lines: ReportLine[]; availableLines?: ReportLine[]; mode?: "items" | "strings"; registerBack?: boolean; editPrices?: boolean;
  stringsApplyLabel?: string; onClose: () => void; onApply: (lines: ReportLine[]) => void;
}) {
  const [draft, setDraft] = useState(() => lines.map((l) => ({ ...l })));
  const saved = lines.find((l) => l.pvConnections)?.pvConnections;
  const spec = specFromLines(draft);
  const data = spec ? sldData(spec, itemsFromLines(editedSystemLines(draft, null))) : null;
  const [connections, setConnections] = useState<PvConnection[]>(() => saved?.map((c) => ({ ...c })) ?? data?.plan.connections.map((c) => ({ ...c })) ?? []);
  const [addKey, setAddKey] = useState("");
  const strings = mode === "strings";
  const distributed = connections.reduce((s, c) => s + c.panels, 0);
  const check = spec && data ? customStringPlan(spec, itemsFromLines(draft).inverter?.key ?? "", connections) : null;
  const badQty = draft.some((l) => !Number.isFinite(l.qty) || l.qty < 0 || l.qty > 100000 || !Number.isFinite(l.price ?? 0) || (l.price ?? 0) < 0 || (["panels", "inverters", "batteries"].includes(reportCategory(l) ?? "") && !Number.isInteger(l.qty)));
  const reason = badQty ? "تحقق من الكميات والأسعار؛ الأجهزة والألواح تتطلب أعداداً صحيحة" : strings && !spec ? "يحتاج المخطط ألواحاً وإنفرتر في المنظومة" : strings && !pvConnectionsSchema.safeParse(connections).success ? "عدد الألواح والإنفرتر والمدخل يجب أن تكون أعداداً صحيحة موجبة" : strings && distributed !== spec?.panels ? "مجموع ألواح الاسترنقات يجب أن يساوي كمية ألواح المنظومة" : "";
  const warning = strings && check && !check.valid && !reason ? check.reason : "";
  const equipmentSignature = (source: ReportLine[]) => JSON.stringify(source.filter((l) => ["panels", "inverters"].includes(reportCategory(l) ?? "") && l.qty > 0).map((l) => [l.key, l.qty]));
  const retainedConnections = equipmentSignature(draft) === equipmentSignature(lines) ? saved ?? null : null;
  const total = draft.reduce((s, l) => s + (l.price ?? 0) * l.qty, 0);
  const qty = (key: string, value: number) => setDraft((p) => p.map((l) => l.key === key ? { ...l, qty: value } : l));
  const connection = (i: number, field: keyof PvConnection, value: number) => setConnections((p) => p.map((c, j) => i === j ? { ...c, [field]: value } : c));
  const remaining = availableLines.filter((l) => !draft.some((d) => d.key === l.key));
  const title = strings ? "توزيع الاسترنقات قبل المخطط" : "تعديل المنظومة";
  const control = "h-10 rounded-lg border bg-background px-2 text-center text-sm";
  useBackLayer(registerBack, onClose);
  return <div className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/70 p-2 sm:p-6" onClick={onClose}>
    <section role="dialog" aria-modal="true" aria-label={title} dir="rtl" className="flex max-h-[95dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl bg-card shadow-2xl" onClick={(e) => e.stopPropagation()}>
      <header className="flex shrink-0 items-center justify-between gap-2 border-b p-3"><b>{title}</b><button type="button" aria-label={`إغلاق ${title}`} onClick={onClose} className="p-2"><X className="h-5 w-5" /></button></header>
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        {!editPrices && <CustomerQuestionVoice question={strings ? "كم عدد الاسترنقات وعدد الألواح في كل استرنق؟" : "ما التعديلات التي تريدها على المنظومة؟"} />}
        <p className="text-xs text-muted-foreground">{strings ? "هذه الاسترنقات المعتمدة حالياً. راجع عددها وألواح كل استرنق أو غيّرها، ثم اعتمد التوزيع." : "أضف أو استبدل أو احذف الأصناف وعدّل كمياتها في هذا العرض فقط؛ لا يتغير الكتالوج أو القالب الأصلي."}</p>
        {!strings ? <>
          {draft.map((l) => <div key={l.key} className="rounded-lg border p-3">
            <div className="mb-2 flex items-center justify-between gap-2"><b className="min-w-0 text-sm">{l.name}</b><button type="button" aria-label={`حذف ${l.name}`} onClick={() => setDraft((p) => p.filter((d) => d.key !== l.key))} className="shrink-0 p-2 text-destructive"><Trash2 className="h-4 w-4" /></button></div>
            {!!availableLines.length && <select aria-label={`استبدال ${l.name}`} value={l.key} onChange={(e) => { const replacement = availableLines.find((r) => r.key === e.target.value); if (replacement) setDraft((p) => p.map((d) => d.key === l.key ? { ...replacement, qty: d.qty } : d)); }} className={`${control} mb-2 w-full`}><option value={l.key}>{l.name}</option>{remaining.filter((r) => reportCategory(r) === reportCategory(l)).map((r) => <option key={r.key} value={r.key}>{r.name}</option>)}</select>}
            <div className="flex flex-wrap items-center gap-2"><button type="button" aria-label={`إنقاص كمية ${l.name}`} className="rounded-lg border p-2" onClick={() => qty(l.key, Math.max(0, l.qty - 1))}><Minus className="h-4 w-4" /></button><input type="number" inputMode="decimal" min="0" max="100000" step="any" aria-label={`كمية ${l.name}`} value={Number.isFinite(l.qty) ? l.qty : ""} onChange={(e) => qty(l.key, e.target.value === "" ? NaN : Number(e.target.value))} className={`${control} w-24`} /><button type="button" aria-label={`زيادة كمية ${l.name}`} className="rounded-lg border p-2" onClick={() => qty(l.key, l.qty + 1)}><Plus className="h-4 w-4" /></button>{editPrices && <label className="text-xs">سعر الوحدة $<input type="number" min="0" step="any" aria-label={`سعر ${l.name}`} value={Number.isFinite(l.price ?? 0) ? l.price ?? 0 : ""} onChange={(e) => setDraft((p) => p.map((d) => d.key === l.key ? { ...d, price: e.target.value === "" ? NaN : Number(e.target.value) } : d))} className={`${control} mr-1 w-24`} /></label>}</div>
            {l.qty === 0 && <p className="mt-1 text-xs text-muted-foreground">سيُحذف الصنف من هذه النسخة عند التطبيق</p>}
          </div>)}
          {!!remaining.length && <div className="flex gap-2"><select aria-label="الصنف المراد إضافته" value={addKey} onChange={(e) => setAddKey(e.target.value)} className={`${control} min-w-0 flex-1`}><option value="">اختر صنفاً لإضافته</option>{remaining.map((l) => <option key={l.key} value={l.key}>{l.name}</option>)}</select><button type="button" disabled={!addKey} onClick={() => { const line = remaining.find((l) => l.key === addKey); if (line) { setDraft((p) => [...p, { ...line, qty: 1 }]); setAddKey(""); } }} className="shrink-0 rounded-lg border px-3 text-sm">إضافة صنف</button></div>}
        </> : <>
          <div className="grid grid-cols-2 gap-2"><label className="text-sm font-bold">عدد الاسترنقات<input aria-label="عدد الاسترنقات" type="number" min="1" max="200" step="1" value={connections.length} onChange={(e) => { const count = Number(e.target.value); if (Number.isInteger(count) && count >= 1 && count <= 200) setConnections((p) => Array.from({ length: count }, (_, i) => p[i] ?? { inverter: 1, mppt: 1, panels: 1 })); }} className={`${control} mt-1 w-full`} /></label><button type="button" onClick={() => setConnections(data?.plan.connections.map((c) => ({ ...c })) ?? [])} className="rounded-lg border p-2 text-sm">استعادة التوزيع التلقائي</button></div>
          <p role="status" className="rounded-lg bg-muted p-3 text-sm font-bold">عدد الاسترنقات: {connections.length} — موزع {distributed} من {spec?.panels ?? 0} لوح</p>
          {connections.map((c, i) => <div key={i} className="rounded-lg border p-3"><div className="mb-2 flex items-center justify-between"><b className="text-sm">استرنق {i + 1} (S{i + 1})</b><button type="button" aria-label={`حذف استرنق ${i + 1}`} onClick={() => setConnections((p) => p.filter((_, j) => j !== i))} className="p-1 text-destructive"><Trash2 className="h-4 w-4" /></button></div><div className="grid grid-cols-3 gap-2"><label className="text-xs">عدد الألواح<input aria-label={`ألواح استرنق ${i + 1}`} type="number" min="1" step="1" value={c.panels || ""} onChange={(e) => connection(i, "panels", Number(e.target.value))} className={`${control} mt-1 w-full`} /></label><label className="text-xs">الإنفرتر<select aria-label={`إنفرتر استرنق ${i + 1}`} value={c.inverter} onChange={(e) => connection(i, "inverter", Number(e.target.value))} className={`${control} mt-1 w-full`}>{Array.from({ length: Math.min(200, Math.max(c.inverter, spec?.invCount ?? 1)) }, (_, j) => <option key={j} value={j + 1}>{j + 1}</option>)}</select></label><label className="text-xs">مدخل MPPT<select aria-label={`مدخل استرنق ${i + 1}`} value={c.mppt} onChange={(e) => connection(i, "mppt", Number(e.target.value))} className={`${control} mt-1 w-full`}>{Array.from({ length: Math.max(c.mppt, data?.limits?.inputs.length ?? 1) }, (_, j) => <option key={j} value={j + 1}>{j + 1}</option>)}</select></label></div><p className="mt-2 text-xs text-muted-foreground">جهد التشغيل التقريبي: {Math.round(c.panels * (data?.panelVmp ?? 0))} فولت</p></div>)}
          <button type="button" disabled={connections.length >= 200} onClick={() => setConnections((p) => [...p, { inverter: 1, mppt: 1, panels: 1 }])} className="w-full rounded-lg border p-3 text-sm font-bold">إضافة استرنق</button>
        </>}
      </div>
      <footer className="shrink-0 space-y-2 border-t p-3"><p className="text-sm font-bold">إجمالي المنظومة: {Number.isFinite(total) ? total.toLocaleString() : "—"} $</p>{reason && <p role="alert" className="text-sm text-destructive">{reason}</p>}{warning && <p role="alert" className="text-sm text-destructive">تنبيه هندسي: {warning}. يمكنك عرض المسودة، لكنها تحتاج مراجعة قبل التنفيذ.</p>}<div className="grid grid-cols-[1fr_auto] gap-2"><button type="button" disabled={!!reason} onClick={() => onApply(editedSystemLines(draft, strings ? connections : retainedConnections))} className="rounded-lg bg-primary p-3 text-sm font-bold text-primary-foreground disabled:opacity-50">{strings ? stringsApplyLabel : "تطبيق وتحديث الملف"}</button><button type="button" onClick={onClose} className="rounded-lg border px-4 text-sm">إلغاء</button></div></footer>
    </section>
  </div>;
}
