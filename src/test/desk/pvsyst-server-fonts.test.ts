import { afterEach, expect, it, vi } from "vitest";
import { PDFDocument } from "pdf-lib";
import { LOGO_B64 } from "@/lib/desk/report-assets/logo";
import { extractText } from "unpdf";
const state = vi.hoisted(() => ({ retries: [] as string[] }));
vi.mock("@pdf-lib/fontkit", async () => {
  const actual = await vi.importActual<{ default: typeof import("@pdf-lib/fontkit") }>("@pdf-lib/fontkit");
  return { default: { ...actual.default, create(bytes: Uint8Array) {
    const font = actual.default.create(bytes);
    const nativeLayout = font.layout.bind(font);
    font.layout = ((text: string, features: Parameters<typeof nativeLayout>[1], script?: string) => {
      if (!script && /[\u0600-\u06ff\ufb50-\ufeff]/.test(text)) throw new Error("this.shaper.plan is not a function");
      if (script) state.retries.push(text);
      return nativeLayout(text, features);
    }) as typeof font.layout;
    return font;
  } } };
});
import { buildReport, annualEnglishText } from "@/lib/desk/pvsyst-pdf";
afterEach(() => { vi.unstubAllGlobals(); state.retries = []; });
it("generates an English-only annual report without reference-Sanaa text or Arabic metadata", async () => {
  const fetchLogo = vi.fn(async () => new Response(Uint8Array.from(atob(LOGO_B64), c => c.charCodeAt(0))));
  vi.stubGlobal("fetch", fetchLogo);
  const name = "تجربة تعديل المنظومة — بيانات صنعاء المرجعية";
  const pdf = await buildReport(name, { kw: 8, invCount: 1, panels: 11, panelW: 720, batKwh: 0, three: false }, undefined, new Date("2026-01-01"), {}, "https://example.test");
  const doc = await PDFDocument.load(pdf);
  expect(doc.getPageCount()).toBe(6);
  expect(doc.getTitle()).toBe("ACTES - Simulation report");
  const { text } = await extractText(pdf, { mergePages: true });
  expect(text).toContain("Project: ACTES");
  expect(text).not.toMatch(/[\u0600-\u06ff\ufb50-\ufeff]/);
  expect(text).not.toMatch(/Sanaa|reference/i);
  expect(state.retries).toEqual([]);
  expect(fetchLogo.mock.calls).toHaveLength(1);
});
it("retains English model codes and converts Arabic digits without printing Arabic words", () => {
  expect(annualEnglishText("سنتك STP-٧٢٠ Wp")).toBe("STP-720 Wp");
});
