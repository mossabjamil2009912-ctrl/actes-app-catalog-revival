import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isEmbedded, persistentCacheAllowed } from "@/lib/catalog/embed-context";
import { fetchWithCatalogSnapshot, readCatalogSnapshot, writeCatalogSnapshot } from "@/lib/catalog/catalog-snapshot";


beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, "", "/");
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

function embed() {
  vi.stubGlobal("self", {});
}

describe("embedded catalog freshness", () => {
  it("disables persistence inside an iframe", () => {
    embed();
    expect(isEmbedded()).toBe(true);
    expect(persistentCacheAllowed()).toBe(false);
  });

  it("disables persistence with sw=off outside an iframe", () => {
    window.history.replaceState({}, "", "/?sw=off");
    expect(isEmbedded()).toBe(false);
    expect(persistentCacheAllowed()).toBe(false);
  });

  it("never reads or writes iframe snapshots and returns current server values", async () => {
    localStorage.setItem("catalogs-list", JSON.stringify(["old"]));
    embed();
    const get = vi.spyOn(Storage.prototype, "getItem");
    const set = vi.spyOn(Storage.prototype, "setItem");
    expect(readCatalogSnapshot("catalogs-list")).toBeNull();
    writeCatalogSnapshot("catalogs-list", ["new"]);
    expect(await fetchWithCatalogSnapshot("catalogs-list", async () => ["server"])).toEqual(["server"]);
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
  });

  it("never falls back to stale iframe data when the server fails", async () => {
    localStorage.setItem("catalogs-list", JSON.stringify(["old"]));
    embed();
    await expect(fetchWithCatalogSnapshot("catalogs-list", async () => { throw new Error("offline"); })).rejects.toThrow("offline");
  });

  it("uses network first and keeps standalone offline fallback", async () => {
    localStorage.setItem("catalogs-list", JSON.stringify(["old"]));
    expect(await fetchWithCatalogSnapshot("catalogs-list", async () => ["server"])).toEqual(["server"]);
    expect(await fetchWithCatalogSnapshot("catalogs-list", async () => { throw new Error("offline"); })).toEqual(["server"]);
  });

  it("still reads live data when storage is denied", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new DOMException("denied", "SecurityError"); });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => { throw new DOMException("denied", "SecurityError"); });
    expect(await fetchWithCatalogSnapshot("catalogs-list", async () => ["server"])).toEqual(["server"]);
  });

});
