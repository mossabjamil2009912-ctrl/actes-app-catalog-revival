import { describe, it, expect } from "vitest";
import { waqf, spokenText, pickMaleVoice, sameSpeechContent } from "@/lib/desk/speech-voice";
describe("speech voice", () => {
  it("pronounces the Arabic and English brand with kasra on ت", () => {
    for (const brand of ["أكتس", "ACTES", "أَكْتَس", "أكتِس"]) {
      expect(spokenText(`أهلاً بك في ${brand}، كيف نخدمك؟`)).toContain("أَكْتِس");
    }
  });
  it("keeps connected vowels and pauses only at sentence endings", () => {
    expect(waqf("قُدْرَةٌ كَبِيرَةٌ. هَلْ تَخْتَارُهَا؟")).toBe("قُدْرَةٌ كَبِيرَةْ. هَلْ تَخْتَارُهَا؟");
    expect(waqf("هَذَا مُهِمٌّ!")).toBe("هَذَا مُهِمّْ!");
    expect(waqf("جَوَابٌ\nسُؤَالٌ")).toBe("جَوَابْ\nسُؤَالْ");
  });
  it("speaks units in Arabic", () => {
    expect(spokenText("**16kWh**")).toContain("16 كِيلُووَاطْ سَاعَةْ");
  });
  it("reads voltage option terminology in Arabic without changing numeric ratings or model codes", () => {
    const voice = spokenText("نظام جهد عالي (High Voltage - HV)، نظام جهد منخفض (Low Voltage - 48V)، F018");
    expect(voice).not.toMatch(/High|Low|Voltage|\bHV\b/);
    expect(voice).toContain("جُهْد عَالٍ");
    expect(voice).toContain("جُهْد مُنْخَفِض");
    expect(voice).toContain("48 فُولْتْ");
    expect(voice).toContain("F018");
  });
  it("uses electrical حِمْل, keeps the article and leaves unrelated words unchanged", () => {
    expect(spokenText("حدد حمل كل فترة. الحمل الكهربائي 20kW F018")).toContain("حِمْل كل فترة");
    expect(spokenText("الحمل الكهربائي")).toContain("الحِمْل الكهربائي");
    expect(spokenText("حملة الأحمال")).toContain("حملة الأَحْمَال");
    expect(spokenText("حِمْل الفترة")).toContain("حِمْل الفترة");
  });
  it("reads standalone units in the load question in Arabic, keeping the written question separate", () => {
    const question = "أدخل حمل الذروة (kW) لتحديد قدرة الإنفرتر المناسب:";
    expect(spokenText(question)).toContain("حِمْل الذروة (كِيلُو وَاط)");
    expect(question).toContain("(kW)");
    expect(spokenText("Huawei F018")).toContain("هُوَاوِي F018");
  });
  it("prefers a male Arabic voice", () => {
    const v = [
      { name: "Laila", lang: "ar-SA" },
      { name: "Tariq", lang: "ar-SA" },
    ];
    expect(pickMaleVoice(v).voice?.name).toBe("Tariq");
  });
  it("permits vowels only and rejects altered numbers or codes", () => {
    expect(sameSpeechContent("قدرة 50 كيلو F018", "قُدْرَةُ 50 كِيلُو F018")).toBe(true);
    expect(sameSpeechContent("قدرة 50 كيلو F018", "قُدْرَةُ 60 كِيلُو F018")).toBe(false);
    expect(sameSpeechContent("F018", "F18")).toBe(false);
    expect(sameSpeechContent("جواب", "هذا جواب")).toBe(false);
  });
  it("does not truncate spoken replies", () => {
    expect(spokenText("كَلَامٌ ".repeat(80) + "النِّهَايَةُ")).toContain("النِّهَايَةْ");
  });
});
