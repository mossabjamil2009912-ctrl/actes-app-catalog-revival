import { describe, expect, it } from "vitest";
import { Blob } from "node:buffer";
import { officePrintAllowed, validateOfficePdf, OFFICE_PRINT_MAX_BYTES } from "@/lib/desk/office-print";

describe("office printing safety", () => {
  it("accepts a PDF within the workflow size limit", async () => {
    await expect(validateOfficePdf(new Blob(["%PDF-" + " ".repeat(100)]) as unknown as globalThis.Blob)).resolves.toBeUndefined();
  });
  it("rejects files that are not PDFs", async () => {
    await expect(validateOfficePdf(new Blob(["not-pdf" + " ".repeat(100)]) as unknown as globalThis.Blob)).rejects.toThrow("PDF");
  });
  it("rejects PDFs larger than the n8n limit", async () => {
    await expect(validateOfficePdf(new Blob(["%PDF-", new Uint8Array(OFFICE_PRINT_MAX_BYTES)]) as unknown as globalThis.Blob)).rejects.toThrow("15");
  });
  it("does not give unsigned public visitors access to the office printer", () => {
    expect(officePrintAllowed({})).toBe(false);
    expect(officePrintAllowed({ mode: "user", customer: true })).toBe(false);
  });
  it("allows verified team members and admins", () => {
    expect(officePrintAllowed({ mode: "admin" })).toBe(true);
    expect(officePrintAllowed({ mode: "user", teamId: "verified-member" })).toBe(true);
  });
  it("never lets the customer path print, even with a verified phone link", () => {
    expect(officePrintAllowed({ mode: "user", customer: true, phone: "967700000000" })).toBe(false);
    expect(officePrintAllowed({ mode: "user", customer: true, teamId: "verified-member" })).toBe(false);
  });
});
