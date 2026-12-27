import { describe, expect, it } from "vitest";
import { parseRanges, downloadBytes, onResult, resultMime } from "@/lib/office/pdf-ops";

describe("parseRanges", () => {
  it("parses ranges and singles with Arabic comma", () => {
    expect(parseRanges("1-3، 5", 10)).toEqual([0, 1, 2, 4]);
  });
  it("clamps to page count and supports open ranges", () => {
    expect(parseRanges("8-", 9)).toEqual([7, 8]);
    expect(parseRanges("20", 5)).toEqual([]);
  });
});

describe("result file types", () => {
  it.each([ ["merged.pdf", "application/pdf"], ["merged.xlsx", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"], ["merged.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"], ["merged.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"], ["pages.zip", "application/zip"] ])("preserves the type of %s", (name, type) => {
    expect(resultMime(name)).toBe(type);
    let actual = "";
    onResult(({ blob }) => { actual = blob.type; });
    try { downloadBytes(new Uint8Array([1, 2, 3]), name); expect(actual).toBe(type); }
    finally { onResult(null); }
  });
});
