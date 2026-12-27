import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchCatalogFile } from "@/lib/desk/customer-documents.server";

afterEach(() => vi.unstubAllGlobals());
describe("customer catalog file redirects", () => {
  it("opens the catalog's same-site asset redirect without credentials", async () => {
    const fetcher = vi.fn()
      .mockResolvedValueOnce(new Response(null, { status: 302, headers: { location: "/__l5e/assets-v1/id/catalog.pdf" } }))
      .mockResolvedValueOnce(new Response("%PDF-1.7", { status: 200 }));
    vi.stubGlobal("fetch", fetcher);
    const result = await fetchCatalogFile("https://example.test/catalogs/catalog.pdf");
    expect(await result.text()).toBe("%PDF-1.7");
    expect(fetcher.mock.calls.map((args) => args[0])).toEqual([
      "https://example.test/catalogs/catalog.pdf", "https://example.test/__l5e/assets-v1/id/catalog.pdf",
    ]);
    expect(fetcher).toHaveBeenLastCalledWith("https://example.test/__l5e/assets-v1/id/catalog.pdf", {
      method: "GET", redirect: "manual", signal: expect.any(AbortSignal),
    });
  });
  it("never follows an off-origin redirect", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 302, headers: { location: "https://other.test/file.pdf" } }));
    vi.stubGlobal("fetch", fetcher);
    await expect(fetchCatalogFile("https://example.test/catalogs/file.pdf")).rejects.toThrow("خارج المصدر المعتمد");
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("bounds redirect loops", async () => {
    const fetcher = vi.fn().mockImplementation(async () => new Response(null, { status: 302, headers: { location: "/catalogs/file.pdf" } }));
    vi.stubGlobal("fetch", fetcher);
    await expect(fetchCatalogFile("https://example.test/catalogs/file.pdf")).rejects.toThrow("تعذر الوصول");
    expect(fetcher).toHaveBeenCalledTimes(4);
  });
});