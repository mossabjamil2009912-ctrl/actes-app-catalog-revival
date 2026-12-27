import { expect, it } from "vitest";
import { customerQuestionSpeech } from "@/components/desk/CustomerQuestionVoice";

it("speaks short system choices without changing the supplied labels", () => {
  const labels = ["النظام السكني", "النظام التجاري", "النظام الصناعي", "النظام الزراعي", "النظام الصحي"];
  expect(customerQuestionSpeech("اختر نوع النظام:", labels)).toBe("اختر نوع النظام:\nسكني، أو تجاري، أو صناعي، أو زراعي، أو صحي.");
  expect(labels[0]).toBe("النظام السكني");
});
it("speaks voltage choices without English or numbering", () => {
  expect(customerQuestionSpeech("اختر الجهد", ["⚡ 1 — نظام جهد عالي (High Voltage - HV)", "🔹 2 — نظام جهد منخفض (Low Voltage - 48V)"])).toBe("اختر الجهد\nجهد عالٍ، أو جهد منخفض.");
});
it("speaks concise units", () => {
  expect(customerQuestionSpeech("كم استهلاكك؟", ["شهري (ك.و/شهر)", "يومي (ك.و/يوم)", "بالساعة (ك.و حمل)"])).toBe("كم استهلاكك؟\nشهري، أو يومي، أو بالساعة.");
});
it("speaks medical goals without explanations", () => {
  expect(customerQuestionSpeech("هدف المنظومة:", ["🛡️ حماية فقط — بطاريات تمنع الانقطاع المفاجئ", "⚖️ تشغيل جزئي بالطاقة الشمسية مع الشبكة/المولد", "☀️ تشغيل كامل بالطاقة الشمسية"])).toBe("هدف المنظومة:\nحماية فقط، أو تشغيل جزئي، أو تشغيل كامل.");
});
it("speaks add-ons without optional notes or navigation", () => {
  expect(customerQuestionSpeech("حدد البنود", ["بند مانعات الصواعق (اختياري)", "لوحة توزيع المولد او الشبكة(اختياري)", "بند قواعد الألواح (اختياري)", "متابعة"])).toBe("حدد البنود\nمانعات الصواعق، أو لوحة التوزيع، أو قواعد الألواح.");
});
it("summarizes consumption distribution", () => {
  expect(customerQuestionSpeech("اختر نسبة الاستهلاك", ["☀️ نهار 70٪ / ليل 30٪", "⚖️ نهار 50٪ / ليل 50٪", "🌙 نهار 30٪ / ليل 70٪", "🕒 حسب ساعات التشغيل"])).toBe("اختر نسبة الاستهلاك\nمعظمها نهار، أو متوازن، أو معظمها ليل، أو حسب الساعات.");
});
it.each([["12kw إنفرتر ثري فاز", "20kw إنفرتر ثري فاز"], ["Hithium 16kWh", "Hithium 8kWh"], ["خيار أول", "خيار ثان", "خيار ثالث", "خيار رابع", "خيار خامس", "خيار سادس"]])("summarizes long technical lists without inventing products", (...labels) => {
  expect(customerQuestionSpeech("اختر من المنتجات", labels)).toBe("اختر من المنتجات\nاختر من القائمة أمامك.");
});
it("retains short support options and question-only screens", () => {
  expect(customerQuestionSpeech("كيف نساعدك؟", ["الدعم الفني", "المساعد الذكي"])).toBe("كيف نساعدك؟\nالدعم الفني، أو المساعد الذكي.");
  expect(customerQuestionSpeech("ما اسمك؟")).toBe("ما اسمك؟");
});