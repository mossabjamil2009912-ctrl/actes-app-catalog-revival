import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { CustomerQuestionVoice, CustomerQuestionVoiceProvider, customerQuestionSpeech } from "@/components/desk/CustomerQuestionVoice";
import { CustomerQuoteSteps } from "@/components/desk/CustomerQuoteSteps";
import { mergeFormulas } from "@/lib/desk/formulas";
import { customerQuote, type AnswerValue, type QuoteState } from "@/lib/desk/customer-quote-engine";
import snapshot from "../../../imports/desk/data/backup/catalog_items.json";
import type { CatItem } from "@/lib/desk/auto-rules";
import { SystemEditor } from "@/components/desk/SystemEditor";

vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: vi.fn(), markSteppedBack: vi.fn() }));
const { speak, cancel } = vi.hoisted(() => ({ speak: vi.fn(), cancel: vi.fn() }));
vi.mock("@/lib/desk/ai-reply-audio", () => ({ createAiReplyAudio: () => ({
  play: speak, stop: cancel, dispose: cancel, setEnabled: vi.fn(),
}) }));
beforeEach(() => { speak.mockClear(); cancel.mockClear(); });
afterEach(() => cleanup());

it("speaks each actual question with available options, not descriptions, and reads the back step", async () => {
  render(<CustomerQuestionVoiceProvider><CustomerQuoteSteps
    context={{ items: [], formulas: mergeFormulas(null), price: 290, hidden: [] }} onResult={() => {}}
  /></CustomerQuestionVoiceProvider>);
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  expect(speak.mock.calls[0]?.[0]).toBe(customerQuestionSpeech("اختر نوع النظام:", ["النظام السكني", "النظام التجاري", "النظام الصناعي", "النظام الزراعي", "النظام الصحي"]));
  fireEvent.click(screen.getByRole("button", { name: "النظام التجاري" }));
  await waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
  expect(speak.mock.calls[1]?.[0]).toBe(customerQuestionSpeech("ما متوسط استهلاكك للطاقة؟", ["فاتورة شهرية (ريال)", "استهلاك (كيلووات)", "استهلاك الديزل (لتر)", "إدخال المنظومة"]));
  expect(speak.mock.calls.map(([u]) => u).join(" ")).toContain("فاتورة شهرية");
  fireEvent.click(screen.getByRole("button", { name: "→ رجوع" }));
  await waitFor(() => expect(speak).toHaveBeenCalledTimes(3));
  expect(speak.mock.calls[2]?.[0]).toBe(customerQuestionSpeech("اختر نوع النظام:", ["النظام السكني", "النظام التجاري", "النظام الصناعي", "النظام الزراعي", "النظام الصحي"]));
});

it("mute stops reading and stays muted across questions; enabling reads the current question", async () => {
  const view = (question: string | null) => <CustomerQuestionVoiceProvider>
    <CustomerQuestionVoice question={question} />
  </CustomerQuestionVoiceProvider>;
  const { rerender, unmount } = render(view("ما استهلاكك؟"));
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  fireEvent.click(screen.getByRole("button", { name: "كتم صوت الأسئلة" }));
  expect(cancel).toHaveBeenCalled();
  rerender(view("ما مصدر الكهرباء؟"));
  expect(screen.getByRole("button", { name: "تشغيل صوت الأسئلة" })).toHaveAttribute("aria-pressed", "true");
  expect(speak).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "تشغيل صوت الأسئلة" }));
  await waitFor(() => expect(speak).toHaveBeenCalledTimes(2));
  expect(speak.mock.calls[1]?.[0]).toBe("ما مصدر الكهرباء؟");
  rerender(view(null));
  expect(speak).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  const beforeExit = cancel.mock.calls.length;
  unmount();
  expect(cancel.mock.calls.length).toBeGreaterThan(beforeExit);
});

it("does not replay while typing or speak outside the customer provider", async () => {
  const view = <CustomerQuestionVoiceProvider><CustomerQuestionVoice question="كم استهلاكك؟" /></CustomerQuestionVoiceProvider>;
  const { rerender } = render(view);
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  rerender(<CustomerQuestionVoiceProvider><CustomerQuestionVoice question="كم استهلاكك؟" /></CustomerQuestionVoiceProvider>);
  expect(speak).toHaveBeenCalledOnce();
  rerender(<CustomerQuestionVoice question="سؤال خارج مسار العملاء" />);
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
  expect(speak).toHaveBeenCalledOnce();
});

it.each(["res", "bill", "diesel", "hour", "manual", "med"])("reads every question and available options in the %s path without descriptions", async (path) => {
  const context = { items: snapshot as CatItem[], formulas: mergeFormulas(null), price: 290, hidden: [] };
  let state: QuoteState = { answers: [] };
  const view = (key: number) => <CustomerQuestionVoiceProvider><CustomerQuoteSteps key={key} context={context} initialState={state} onResult={() => {}} /></CustomerQuestionVoiceProvider>;
  const rendered = render(view(0));
  let count = 0;
  for (let index = 0; index < 45; index++) {
    const result = customerQuote({ state, action: "refresh" }, context);
    if (index) rendered.rerender(view(index));
    if (result.step.terminal) { expect(speak).toHaveBeenCalledTimes(count); break; }
    const step = result.step;
    const merged = ["unit", "value", "value-hours"].includes(step.id) && state.answers.some((a) => a.step === "method" && a.value === "kwh");
    const title = merged && step.id === "unit" ? customerQuote({ state, action: "answer", value: "month" }, context).step.title : step.title;
    count++;
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(count));
    const spokenOptions = (merged ? customerQuote({ state: { answers: state.answers.filter((a) => a.step !== "unit") }, action: "refresh" }, context).step.options : step.options).filter((o) => !o.disabled && o.id !== "continue").map((o) => o.label);
    expect(speak.mock.calls.at(-1)?.[0]).toBe(customerQuestionSpeech(title, spokenOptions));
    let value: AnswerValue | undefined;
    const choices: Record<string, AnswerValue> = {
      system: path === "res" || path === "med" ? path : "com",
      method: path === "hour" ? "kwh" : path,
      unit: "hour", "value-hours": { from: 8, to: 22, kw: 6, periods: "" },
      value: path === "res" || path === "bill" ? 40000 : path === "diesel" ? 500 : 100,
      source: "gen", night: "50", voltage: "hv", "inverter-mode": path === "res" || path === "bill" ? "pick" : "load", load: 10,
      "manual-battery": "yes", "med-source": "grid", "med-goal": "partial", "med-extra": 2,
    };
    value = choices[step.id];
    if (value === undefined && step.multi) value = {};
    if (value === undefined && step.fields.length) value = step.fields.length === 1 ? 1 : Object.fromEntries(step.fields.map((f, i) => [f.id, f.value ?? (step.id === "med-devices" ? (i === 0 ? 1 : 0) : Math.max(1, f.min ?? 0))]));
    value ??= step.options.find((o) => !o.disabled)?.id;
    if (value === undefined) throw new Error(`No answer for ${path}: ${step.id}`);
    const next = customerQuote({ state: result.state, action: "answer", value }, context);
    expect(next.error).toBeUndefined();
    state = next.state;
  }
  expect(customerQuote({ state, action: "refresh" }, context).step.terminal).toBe(true);
});

it.each(["items", "strings"] as const)("reads only the customer %s editor question and does not replay for quantity changes", async (mode) => {
  render(<CustomerQuestionVoiceProvider><SystemEditor mode={mode} editPrices={false} lines={[
    { key: "INV_DEYE_8K_1P", name: "إنفرتر دايا 8 كيلو", category: "inverters", qty: 1, price: 100 },
    { key: "PV_SUNTECH_720", name: "ألواح سنتك 720 وات", category: "panels", qty: 11, price: 10 },
  ]} onClose={() => {}} onApply={() => {}} /></CustomerQuestionVoiceProvider>);
  await waitFor(() => expect(speak).toHaveBeenCalledOnce());
  expect(speak.mock.calls[0]?.[0]).toBe(mode === "strings" ? "كم عدد الاسترنقات وعدد الألواح في كل استرنق؟" : "ما التعديلات التي تريدها على المنظومة؟");
  fireEvent.change(screen.getByLabelText(mode === "strings" ? "عدد الاسترنقات" : "كمية ألواح سنتك 720 وات"), { target: { value: "2" } });
  expect(speak).toHaveBeenCalledOnce();
});