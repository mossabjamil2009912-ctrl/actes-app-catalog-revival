import AmiriRegular from "@/assets/office/Amiri-Regular.ttf.asset.json";
import AmiriBold from "@/assets/office/Amiri-Bold.ttf.asset.json";
import CairoRegular from "@/assets/office/Cairo-Regular.ttf.asset.json";
import CairoBold from "@/assets/office/Cairo-Bold.ttf.asset.json";
import IBMPlexSansArabicRegular from "@/assets/office/IBMPlexSansArabic-Regular.ttf.asset.json";
import IBMPlexSansArabicBold from "@/assets/office/IBMPlexSansArabic-Bold.ttf.asset.json";
import TajawalRegular from "@/assets/office/Tajawal-Regular.ttf.asset.json";
import TajawalBold from "@/assets/office/Tajawal-Bold.ttf.asset.json";
const FONT_ASSETS = { "Amiri-Regular": AmiriRegular.url, "Amiri-Bold": AmiriBold.url, "Cairo-Regular": CairoRegular.url, "Cairo-Bold": CairoBold.url, "IBMPlexSansArabic-Regular": IBMPlexSansArabicRegular.url, "IBMPlexSansArabic-Bold": IBMPlexSansArabicBold.url, "Tajawal-Regular": TajawalRegular.url, "Tajawal-Bold": TajawalBold.url };
/** One local font registry for editor rendering and PDF embedding. */
export const PDF_FONTS = [
  { family: "Cairo", file: "Cairo", label: "Cairo — القاهرة" },
  { family: "Tajawal", file: "Tajawal", label: "Tajawal — تجوّل" },
  { family: "IBM Plex Sans Arabic", file: "IBMPlexSansArabic", label: "IBM Plex Arabic" },
  { family: "Amiri", file: "Amiri", label: "Amiri — أميري" },
] as const;

export function matchedPdfFont(name: string) {
  const normalized = name.toLowerCase().replace(/[\s_-]/g, "");
  return PDF_FONTS.find((f) => normalized.includes(f.family.toLowerCase().replace(/\s/g, "")));
}

export function pdfFontUrl(font: string, bold = false) {
  const matched = matchedPdfFont(font);
  const first = font.split(",")[0] ?? "";
  const serif = /amiri|serif|naskh|times/i.test(first) && !/sans/i.test(first);
  const file = matched?.file ?? (serif ? "Amiri" : "IBMPlexSansArabic");
  return FONT_ASSETS[`${file}-${bold ? "Bold" : "Regular"}` as keyof typeof FONT_ASSETS];
}

let loaded: Promise<void> | undefined;
/** Some fonts omit isolated presentation forms but contain their nominal letters. */
export function supportedArabicGlyph(char: string, supported: ReadonlySet<number>) {
  const point = char.codePointAt(0);
  return point !== undefined && supported.has(point) ? char : char.normalize("NFKC");
}

export function loadPdfFonts() {
  if (!loaded) {
    loaded = Promise.all(PDF_FONTS.flatMap((f) => [false, true].map(async (bold) => {
      const face = new FontFace(f.family, `url("${pdfFontUrl(f.family, bold)}")`, { weight: bold ? "700" : "400" });
      document.fonts.add(await face.load());
    }))).then(() => undefined).catch((error: unknown) => { loaded = undefined; throw error; });
  }
  return loaded;
}