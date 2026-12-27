import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { inflateSync } from "node:zlib";
import { buildSld, sldStringRowLayout } from "@/lib/desk/sld-pdf";
import { itemsFromLines } from "@/lib/desk/report-items";
import { extractText } from "unpdf";
import type { SystemSpec } from "@/lib/desk/pvsyst-calc";

const SPEC: SystemSpec = { kw: 10, invCount: 1, three: false, panels: 16, panelW: 720, batKwh: 16 };

// pdf-lib writes the page fill colours as "r g b rg" operators; these two pin the palettes.
const DARK_BG = "0.043137254901960784 0.1450980392156863 0.27058823529411763 rg"; // #0B2545
const LIGHT_BOX = "0.9725490196078431 0.9803921568627451 0.9882352941176471 rg"; // #F8FAFC

function pdfText(bin: Uint8Array): string {
  const buf = Buffer.from(bin);
  let out = buf.toString("latin1");
  let idx = 0;
  for (;;) {
    const s = buf.indexOf("stream", idx);
    if (s === -1) break;
    const e = buf.indexOf("endstream", s);
    if (e === -1) break;
    let start = s + 6;
    if (buf[start] === 0x0d) start++;
    if (buf[start] === 0x0a) start++;
    try {
      out += inflateSync(buf.subarray(start, e)).toString("latin1");
    } catch {
      /* not flate */
    }
    idx = e + 9;
  }
  return out;
}

describe("buildSld display options", () => {
  it("defaults to the white background", async () => {
    const text = pdfText(await buildSld("Test", SPEC, new Date("2026-01-01")));
    expect(text).not.toContain(DARK_BG);
    expect(text).toContain(LIGHT_BOX);
  });

  it("defaults to landscape (width > height) and switches to portrait (height > width)", async () => {
    const landscape = await PDFDocument.load(await buildSld("Test", SPEC, new Date("2026-01-01")));
    const lp = landscape.getPage(0);
    expect(lp.getWidth()).toBeGreaterThan(lp.getHeight());
    expect(lp.getWidth()).toBeCloseTo(841.89, 2);
    expect(lp.getHeight()).toBeCloseTo(595.28, 2);

    const portrait = await PDFDocument.load(
      await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { orientation: "portrait" }),
    );
    const pp = portrait.getPage(0);
    expect(pp.getHeight()).toBeGreaterThan(pp.getWidth());
    expect(pp.getWidth()).toBeCloseTo(595.28, 2);
    expect(pp.getHeight()).toBeCloseTo(841.89, 2);
    expect(pp.getWidth()).toBe(lp.getHeight());
    expect(pp.getHeight()).toBe(lp.getWidth());
  });

  it("generates distinct PDFs for dark and light themes", async () => {
    const dark = await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { theme: "dark" });
    const light = await buildSld("Test", SPEC, new Date("2026-01-01"), {}, { theme: "light" });
    expect(Buffer.compare(Buffer.from(dark), Buffer.from(light))).not.toBe(0);
  });
});

it.each(["portrait", "landscape"] as const)("keeps all 48 adopted strings on one %s A4 page", async (orientation) => {
  const connections = Array.from({length:48}, (_, i) => ({inverter:1, mppt:i+1, panels:10}));
  const bytes = await buildSld("Test", {...SPEC,panels:480}, new Date("2026-01-01"), itemsFromLines([
    {key:"INV_DEYE_8K_1P",name:"Deye",category:"inverters",qty:1,pvConnections:connections},
  ]), {orientation});
  expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1);
  const {text} = await extractText(bytes, {mergePages:true});
  expect(text).toContain("S(1-48)= 10 x 720 Wp");
  expect(text).not.toContain("S2");
});

it("writes equal strings as one S(from-to)= row and keeps a different string on its own row", async () => {
  const connections = [
    ...Array.from({length:9}, (_, i) => ({inverter:1, mppt:i+1, panels:10})),
    {inverter:1, mppt:10, panels:8},
  ];
  const bytes = await buildSld("Test", {...SPEC,panels:98}, new Date("2026-01-01"), itemsFromLines([
    {key:"INV_DEYE_8K_1P",name:"Deye",category:"inverters",qty:1,pvConnections:connections},
  ]));
  const {text} = await extractText(bytes, {mergePages:true});
  expect(text).toContain("S(1-9)= 10 x 720 Wp");
  expect(text).toContain("S10= 8 x 720 Wp");
  expect(text).not.toContain("S1:");
  expect(text).not.toContain("S3");
});

it("shrinks dense string text and spacing substantially without exceeding the single-page PV area", () => {
  const normal = sldStringRowLayout(6);
  const dense = sldStringRowLayout(48);
  expect(dense.textSize).toBeLessThan(normal.textSize / 3);
  expect(dense.detailSize).toBeLessThan(normal.detailSize / 3);
  expect(dense.rowGap * 48).toBeLessThanOrEqual(292);
  expect(dense.textSize + dense.detailSize + dense.rowGap * 0.08).toBeLessThan(dense.rowGap);
});
