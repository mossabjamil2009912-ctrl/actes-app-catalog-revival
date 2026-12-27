import { describe, expect, it, vi, afterEach } from "vitest";
import { parseSourceLibrary } from "@/lib/desk/catalog-source";
import { remoteList, remoteFile } from "@/lib/desk/catalog-remote.server";
const ORIGIN = "https://app.test";
const library = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@tanstack/react-start/server", () => ({ getRequest: () => new Request("https://app.test/desk/catalogs") }));
vi.mock("@/lib/catalog/library-export.server", () => ({ loadLibraryExport: library.load }));
const id = "20185a76-07b9-4cb9-aef0-4cd1bc8c0f04";
const docId = "2ed849ab-f532-55ce-b536-fc5887f956b8";
const item = { id, title: "Approved manual", created_at: "2026-12-16", file_url: `${ORIGIN}/manual.pdf` };
const source = { categories: [], catalogs: [item], documents: [{
  id: docId, title: "Approved certificate", type: "certificate", file_url: `${ORIGIN}/certificate.pdf`,
}] };
afterEach(() => vi.clearAllMocks());
describe("approved catalog source", () => {
  it("includes both catalogs and additional product files", () => {
    expect(parseSourceLibrary(source, ORIGIN).catalogs.map((c) => c.id)).toEqual([id, docId]);
  });
  it("keeps documents whose page count is unknown", () => {
    expect(parseSourceLibrary({ ...source, documents: [{ ...source.documents[0], page_count: null }] }, ORIGIN).catalogs[1]?.id).toBe(docId);
  });
  it("rejects files from an unrelated source", () => {
    expect(() => parseSourceLibrary({ ...source, catalogs: [{ ...item, file_url: "https://other.example/manual.pdf" }] }, ORIGIN)).toThrow();
  });
  it("rejects files from the old separate catalog site", () => {
    expect(() => parseSourceLibrary({ ...source, catalogs: [{ ...item, file_url: "https://catalog-project-compass.lovable.app/manual.pdf" }] }, ORIGIN)).toThrow();
  });
  it("permits source-listed YouTube product videos", () => {
    expect(parseSourceLibrary({ ...source, documents: [{ ...source.documents[0], file_url: "https://www.youtube.com/watch?v=abc", type: "video" }] }, ORIGIN).catalogs[1]?.media_type).toBe("youtube");
  });
  it("reads this project's library on the address the app is opened on", async () => {
    library.load.mockResolvedValue(source);
    expect((await remoteFile(docId))?.file_url).toBe(`${ORIGIN}/certificate.pdf`);
    expect(library.load).toHaveBeenCalledTimes(1);
    expect(library.load).toHaveBeenCalledWith(ORIGIN);
  });
  it("does not fall back to another library when the source fails", async () => {
    library.load.mockResolvedValue(null);
    await expect(remoteList()).rejects.toThrow("مصدر الكتالوجات المعتمد");
  });
  it("does not return a catalog absent from the library", async () => {
    library.load.mockResolvedValue(source);
    expect(await remoteFile("1a1e7af8-1d20-4168-a95f-facd36f5380b")).toBeNull();
  });
});
