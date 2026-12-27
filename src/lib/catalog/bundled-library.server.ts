import library from "./bundled-library.json";
import { withoutDatabase } from "@/lib/preview-mode";
import type { CatalogItem } from "./catalog.functions";

const normalize = (value: string) => value.toLowerCase().replace(/[أإآ]/g, "ا").replace(/\s+/g, " ").trim();

// Files without a site path live in private storage, which is not connected yet.
const publicPath = (path: string | null) => (path?.startsWith("/") ? path : null);

/** The owner's exported catalog list, served only until the database is connected; null afterwards. */
export function bundledLibrary() {
  if (!withoutDatabase()) return null;
  return {
    list(): { categories: { id: string; name: string }[]; catalogs: CatalogItem[] } {
      return {
        categories: library.categories,
        catalogs: library.catalogs.map(({ file_path, cover_path, ...row }) => ({ ...row, cover_url: publicPath(cover_path), file_url: publicPath(file_path) })),
      };
    },
    search(query: string): string[] {
      const words = normalize(query).split(" ");
      return library.catalogs
        .filter((row) => {
          const text = normalize(`${row.title} ${row.keywords} ${row.description}`);
          return words.every((word) => text.includes(word));
        })
        .map((row) => row.id);
    },
    get(id: string) {
      const row = library.catalogs.find((item) => item.id === id);
      if (!row) return null;
      return {
        id: row.id, title: row.title, description: row.description, language: row.language,
        category: library.categories.find((item) => item.id === row.category_id)?.name ?? null,
        page_count: row.page_count, file_url: publicPath(row.file_path), download_url: publicPath(row.file_path),
      };
    },
  };
}
