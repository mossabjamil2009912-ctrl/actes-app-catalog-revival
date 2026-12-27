import cairoBold from "@/assets/office/Cairo-Bold.ttf.asset.json";
import tajawalRegular from "@/assets/office/Tajawal-Regular.ttf.asset.json";
import { describe, expect, it } from "vitest";
import { pdfFontUrl, supportedArabicGlyph } from "@/lib/office/pdf-fonts";
import { cssFontFor } from "@/lib/office/pdf-render";

describe("PDF font matching", () => {
  it("writes isolated dal and beh even when their presentation codepoints are absent", () => {
    expect(supportedArabicGlyph("\uFEA9", new Set([0x062f]))).toBe("د");
    expect(supportedArabicGlyph("\uFE8F", new Set([0x0628]))).toBe("ب");
  });
  it("retains supported connected forms", () => {
    expect(supportedArabicGlyph("\uFEE4", new Set([0xfee4]))).toBe("\uFEE4");
  });
  it("keeps Cairo instead of substituting IBM Plex", () => {
    expect(cssFontFor("ABCDEF+Cairo-Bold", "sans-serif", true)).toBe('"Cairo", sans-serif');
    expect(pdfFontUrl('"Cairo", sans-serif', true)).toBe(cairoBold.url);
  });
  it("uses Tajawal for both the editor and saved text", () => {
    expect(cssFontFor("Tajawal-Regular", "sans-serif", true)).toBe('"Tajawal", sans-serif');
    expect(pdfFontUrl('"Tajawal", sans-serif')).toBe(tajawalRegular.url);
  });
});