import { z } from "zod";
import { documentType } from "@/lib/desk/catalog-pick";

/** Files this project serves itself; the library lives in this project, so its origin is the current one. */
const LOCAL_FILE = /^\/(?:__l5e\/assets-v1|catalogs|brand-docs)\//;
/** Same-site path for a project file, so viewers follow whatever domain the page is opened on. */
export function catalogPdfUrl(url: string, origin = typeof window === "undefined" ? "" : window.location.origin): string {
  try {
    const parsed = new URL(url, origin || undefined);
    const own = parsed.origin === origin || parsed.hostname === "localhost";
    return own && LOCAL_FILE.test(parsed.pathname) ? `${parsed.pathname}${parsed.search}` : url;
  } catch { return url; }
}
const schemas = (origin: string) => {
const sourceUrl = z.string().url().refine((url) => new URL(url).origin === origin,
  "ملف خارج المصدر المعتمد");
const catalog = z.object({
  id: z.string().uuid(), title: z.string(), description: z.string().default(""),
  keywords: z.string().default(""), category_id: z.string().nullable().default(null),
  language: z.string().default("en"), page_count: z.number().nullish().transform((n) => n ?? 0),
  created_at: z.string(), cover_url: sourceUrl.nullable().default(null), file_url: sourceUrl,
});
const documentUrl = z.string().url().refine((url) => {
  const parsed = new URL(url);
  return parsed.origin === origin || (parsed.protocol === "https:" &&
    ["www.youtube.com", "youtube.com", "youtu.be"].includes(parsed.hostname));
}, "رابط غير مسموح في ملفات المصدر");
const document = z.object({
  id: z.string().uuid(), title: z.string(), brand: z.string().default(""),
  type: z.string().default("datasheet"), product: z.string().default(""),
  supported_models: z.array(z.string()).default([]), language: z.string().default("en"),
  page_count: z.number().nullish().transform((n) => n ?? 0), catalog_id: z.string().nullable().default(null),
  file_url: documentUrl, cover_url: sourceUrl.nullable().default(null),
});
return { catalog, document };
};
export function parseSourceLibrary(value: unknown, origin: string) {
  const { catalog, document } = schemas(origin);
  const source = z.object({
    categories: z.array(z.object({ id: z.string(), name: z.string() })),
    catalogs: z.array(catalog), documents: z.array(document).default([]),
  }).parse(value);
  const byId = new Map(source.catalogs.map((c) => [c.id, c]));
  const entries = source.catalogs.map((c) => ({ ...c, doc_type: documentType(c.title), media_type: "pdf" }));
  const ids = new Set(entries.map((c) => c.id));
  for (const d of source.documents) {
    if (ids.has(d.id)) continue;
    ids.add(d.id);
    const parent = d.catalog_id ? byId.get(d.catalog_id) : undefined;
    entries.push({
      id: d.id, title: d.title, description: d.product,
      keywords: [d.brand, d.product, ...d.supported_models].join(" "),
      category_id: parent?.category_id ?? null, language: d.language,
      page_count: d.page_count, created_at: parent?.created_at ?? "",
      cover_url: d.cover_url, file_url: d.file_url, doc_type: d.type,
      media_type: /youtube\.com|youtu\.be/.test(d.file_url) ? "youtube" : d.type === "video" ? "video" : "pdf",
    });
  }
  return { categories: source.categories, catalogs: entries };
}
