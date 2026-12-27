import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { CustomerQuoteSteps } from "@/components/desk/CustomerQuoteSteps";
import { CustomerConsumptionStep } from "@/components/desk/CustomerConsumptionStep";
import { customerQuote, type QuoteContext, type QuoteState } from "@/lib/desk/customer-quote-engine";
import { mergeFormulas } from "@/lib/desk/formulas";

vi.mock("@/lib/desk/use-back-layer", () => ({ useBackLayer: vi.fn(), markSteppedBack: vi.fn() }));
afterEach(cleanup);
const context: QuoteContext = { items: [], formulas: mergeFormulas(null), price: 290, hidden: [] };
const state: QuoteState = { answers: [{ step: "system", value: "com" }, { step: "method", value: "kwh" }] };
function merged() {
  const onComplete = vi.fn();
  render(<CustomerConsumptionStep result={customerQuote({ state, action: "refresh" }, context)} context={context} onComplete={onComplete} />);
  return onComplete;
}
it("merges monthly selection and entry and submits both engine answers together", () => {
  const complete = merged();
  expect(screen.getByRole("button", { name: "شهري (ك.و/شهر)" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText("حدد وحدة الاستهلاك:")).not.toBeInTheDocument();
  fireEvent.change(screen.getByRole("textbox", { name: "كم استهلاكك الشهري بالكيلووات؟" }), { target: { value: "3000" } });
  fireEvent.click(screen.getByRole("button", { name: "متابعة" }));
  expect(complete).toHaveBeenCalledWith({ answers: [...state.answers, { step: "unit", value: "month" }, { step: "value", value: 3000 }] });
});
it("switches to daily input without leaving the merged screen", () => {
  const complete = merged();
  fireEvent.click(screen.getByRole("button", { name: "يومي (ك.و/يوم)" }));
  fireEvent.change(screen.getByRole("textbox", { name: "كم استهلاكك اليومي بالكيلووات؟" }), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "متابعة" }));
  expect(complete).toHaveBeenCalledWith({ answers: [...state.answers, { step: "unit", value: "day" }, { step: "value", value: 100 }] });
});
it("uses interactive periods and passes every period to the unchanged calculator", () => {
  const complete = merged();
  fireEvent.click(screen.getByRole("button", { name: "بالساعة (ك.و حمل)" }));
  fireEvent.change(screen.getByLabelText("حمل الفترة 1"), { target: { value: "2" } });
  fireEvent.click(screen.getByRole("button", { name: "إضافة فترة" }));
  expect(screen.getByRole("button", { name: "متابعة" })).toBeDisabled();
  fireEvent.change(screen.getByLabelText("حمل الفترة 2"), { target: { value: "3" } });
  fireEvent.click(screen.getByRole("button", { name: "متابعة" }));
  const nextState = complete.mock.calls[0]?.[0] as QuoteState;
  expect(nextState.answers).toEqual([...state.answers, { step: "unit", value: "hour" }, { step: "value-hours", value: { from: 8, to: 22, kw: 2, periods: "18-23-3" } }]);
  const next = customerQuote({ state: nextState, action: "answer", value: "none" }, context);
  expect(next.daily).toBe(43);
});
it("does not allow missing consumption or a zero-duration loaded period", () => {
  const complete = merged();
  expect(screen.getByRole("button", { name: "متابعة" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "بالساعة (ك.و حمل)" }));
  fireEvent.change(screen.getByLabelText("حمل الفترة 1"), { target: { value: "2" } });
  fireEvent.change(screen.getByLabelText("نهاية الفترة 1"), { target: { value: "8" } });
  expect(screen.getByRole("button", { name: "متابعة" })).toBeDisabled();
  expect(complete).not.toHaveBeenCalled();
});
it("returns from source to the merged screen and then directly to the method screen", () => {
  render(<CustomerQuoteSteps context={context} initialState={state} onResult={() => {}} />);
  fireEvent.click(screen.getByRole("button", { name: "يومي (ك.و/يوم)" }));
  fireEvent.change(screen.getByRole("textbox", { name: "كم استهلاكك اليومي بالكيلووات؟" }), { target: { value: "100" } });
  fireEvent.click(screen.getByRole("button", { name: "متابعة" }));
  expect(screen.getByText("ما هو مصدر الكهرباء الحالي لديك؟")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "→ رجوع" }));
  expect(screen.getByRole("button", { name: "يومي (ك.و/يوم)" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "→ رجوع" }));
  expect(screen.getByText("ما متوسط استهلاكك للطاقة؟")).toBeInTheDocument();
});