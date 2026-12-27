import { describe, expect, it, vi } from "vitest";
import { CUSTOMER_PRICE_NOTICE, isIndividualPriceQuestion } from "@/lib/desk/assistant-presentation";
import { documentSnapshotSchema } from "@/lib/desk/customer-documents";
import { renderCustomerDocument } from "@/lib/desk/customer-document-render";
import { quoteBody } from "@/lib/desk/quote-document";
import { customerQuote, type QuoteContext, type AnswerValue } from "@/lib/desk/customer-quote-engine";
import { mergeFormulas } from "@/lib/desk/formulas";
import type { CatItem } from "@/lib/desk/auto-rules";
import catalog from "../../../imports/desk/data/backup/catalog_items.json";
vi.mock("@/lib/desk/gemini.server", () => ({ streamGemini: vi.fn(), AiError: class extends Error {} }));
import { streamAnswer } from "@/lib/desk/catalog-assistant.server";
describe("customer individual price policy", () => {
  it("versions new document snapshots so requests do not reuse a package-only PDF, while accepting saved snapshots", () => {
    const source = { lines: [{ key: "INV_TEST", name: "إنفرتر اختبار", qty: 2, price: 100 }] };
    const current = documentSnapshotSchema.parse(source);
    const previous = documentSnapshotSchema.parse({ ...source, pricingPolicy: "package-only-v1" });
    expect(current.pricingPolicy).toBe("item-prices-v2");
    expect(previous.pricingPolicy).toBe("package-only-v1");
    expect(JSON.stringify(current)).not.toBe(JSON.stringify(previous));
  });
  it.each(["كم سعر سوليس 50؟", "بكم البطارية", "Solis 50 price"])("blocks product price question %s without model retrieval", async (question) => {
    expect(isIndividualPriceQuestion(question)).toBe(true);
    const stream = await streamAnswer([{ role: "user", content: question }], { admin: false, phone: null, teamId: null });
    expect(await new Response(stream).text()).toBe(CUSTOMER_PRICE_NOTICE);
  });
  it.each(["أريد عرض سعر منظومة", "فاتورتي 40000", "ما مواصفات سوليس 50؟"])("does not misclassify %s as product pricing", (question) => {
    expect(isIndividualPriceQuestion(question)).toBe(false);
  });
  it("customer and assistant quote files show all six columns, unit prices, line totals and package total", async () => {
    const snapshot = documentSnapshotSchema.parse({ lines: [
      { key: "INV_TEST", name: "إنفرتر اختبار", unit: "عدد", qty: 2, price: 1234.56, specs: [] },
      { key: "PV_TEST", name: "ألواح اختبار", unit: "عدد", qty: 3, price: 321.12, specs: [] },
    ] });
    const customer = await renderCustomerDocument("quote", snapshot, "http://localhost:8080");
    expect(customer.html).toContain("1,234.56");
    expect(customer.html).toContain("2,469.12");
    expect(customer.html).toContain("321.12");
    expect(customer.html).toContain("963.36");
    expect(customer.html).toContain("3,432.48");
    for (const heading of ["م", "الصنف والمواصفات", "الوحدة", "الكمية", "السعر", "الإجمالي"]) {
      expect(customer.html).toContain(`<th>${heading}</th>`);
    }
    expect(quoteBody("Q", { name: "", phone: "", city: "" }, snapshot.lines, "").html).toContain("1,234.56");
  });
  it.each(["res", "com"])("keeps %s choices free of individual prices without changing positive package costing", (system) => {
    const context: QuoteContext = { items: catalog as CatItem[], formulas: mergeFormulas({ lvMaxNightKwh: 45 }), price: 290, hidden: [] };
    let result = customerQuote({ state: { answers: [] }, action: "refresh" }, context);
    const values: AnswerValue[] = system === "res" ? ["res", 40000] : ["com", "kwh", "day", 90, "none", "50"];
    for (const value of values) result = customerQuote({ state: result.state, action: "answer", value }, context);
    for (let i = 0; i < 40 && !result.step.terminal; i++) {
      expect(JSON.stringify(result.step)).not.toContain("$");
      expect(result.step.title).not.toContain("السعر للوح");
      const value = result.step.id === "load" ? 10 : result.step.multi ? {} : result.step.options[0]?.id;
      if (value === undefined) throw new Error(result.step.id);
      result = customerQuote({ state: result.state, action: "answer", value }, context);
    }
    expect(result.step.terminal).toBe(true);
    expect(result.lines.reduce((sum, line) => sum + line.qty * line.price, 0)).toBeGreaterThan(0);
  });
});