import { z } from "zod";
import { catalogPdfUrl } from "@/lib/desk/catalog-source";
import { remoteList } from "@/lib/desk/catalog-remote.server";

/** Sends the reader to a PDF listed by this project's library. No arbitrary URL or private storage access. */
export async function serveCatalogPdf(request: Request): Promise<Response> {
  const id = z.string().uuid().safeParse(new URL(request.url).searchParams.get("id"));
  if (!id.success) return new Response("معرّف كتالوج غير صالح", { status: 400 });
  try {
    const entry = (await remoteList()).catalogs.find((c) => c.id === id.data);
    if (!entry || entry.media_type !== "pdf") return new Response("الكتالوج غير متاح في المصدر المعتمد", { status: 404 });
    const path = catalogPdfUrl(entry.file_url, new URL(entry.file_url).origin);
    if (!path.startsWith("/") || path.startsWith("//") || !/\.pdf$/i.test(path))
      return new Response("رابط كتالوج غير مسموح", { status: 400 });
    return new Response(null, { status: 302, headers: { location: path, "cache-control": "public, max-age=300" } });
  } catch {
    return new Response("تعذر الوصول إلى مصدر الكتالوجات المعتمد؛ حاول مجدداً", { status: 502 });
  }
}
