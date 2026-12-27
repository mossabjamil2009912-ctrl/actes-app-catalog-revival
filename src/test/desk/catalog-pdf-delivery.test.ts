import { afterEach, expect, it, vi } from "vitest";
import { catalogPdfUrl } from "@/lib/desk/catalog-source";
import { serveCatalogPdf } from "@/lib/desk/catalog-pdf.server";
const source = vi.hoisted(() => ({ list: vi.fn() }));
vi.mock("@/lib/desk/catalog-remote.server", () => ({ remoteList: source.list }));
const ORIGIN = "https://app.test";
const id = "39fd8c02-79c4-4b72-bfb2-6ab54c2423fd";
const url = `${ORIGIN}/catalogs/${id}.pdf`;
const request = () => new Request(`${ORIGIN}/api/public/catalog-pdf?id=${id}`);
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
it("sends the reader to the listed PDF on the same site", async () => {
  source.list.mockResolvedValue({ catalogs: [{ id, file_url: url, media_type: "pdf" }] });
  const response = await serveCatalogPdf(request());
  expect(response.status).toBe(302);
  expect(response.headers.get("location")).toBe(`/catalogs/${id}.pdf`);
});
it("turns project files into same-site paths and leaves other providers unchanged", () => {
  expect(catalogPdfUrl(url, ORIGIN)).toBe(`/catalogs/${id}.pdf`);
  expect(catalogPdfUrl(`${ORIGIN}/__l5e/assets-v1/uuid/file.pdf`, ORIGIN)).toBe("/__l5e/assets-v1/uuid/file.pdf");
  expect(catalogPdfUrl(`https://other.test/catalogs/${id}.pdf`, ORIGIN)).toContain("other.test");
  expect(catalogPdfUrl("https://www.youtube.com/watch?v=abc", ORIGIN)).toContain("youtube.com");
});
it("refuses unknown catalog IDs and arbitrary URL injection", async () => {
  source.list.mockResolvedValue({ catalogs: [] });
  expect((await serveCatalogPdf(request())).status).toBe(404);
  expect((await serveCatalogPdf(new Request(`${ORIGIN}/api/public/catalog-pdf?id=https://private.test`))).status).toBe(400);
});
it("refuses a listed file that is not a project PDF", async () => {
  source.list.mockResolvedValue({ catalogs: [{ id, file_url: "https://private.test/secret.pdf", media_type: "pdf" }] });
  expect((await serveCatalogPdf(request())).status).toBe(400);
});
