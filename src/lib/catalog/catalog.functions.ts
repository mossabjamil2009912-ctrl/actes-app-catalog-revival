import { createServerFn } from "@tanstack/react-start";

const BUCKET = "catalogs";
import { cleanMsgs } from "./messages";
export type CatalogItem = {
  id: string;
  title: string;
  description: string;
  keywords: string;
  category_id: string | null;
  language: string;
  page_count: number;
  created_at: string;
  cover_url: string | null;
  file_url: string | null;
};

export const listCatalogs = createServerFn({ method: "GET" }).handler(async () => {
  const { bundledLibrary } = await import("./bundled-library.server");
  const bundled = bundledLibrary();
  if (bundled) return bundled.list();
  const { publicLibraryClient } = await import("./library-specs.server");
  const sb = publicLibraryClient();
  const [{ data: cats }, { data: rows }] = await Promise.all([
    sb.from("categories").select("id,name").order("name"),
    sb.from("catalogs").select("*").order("created_at", { ascending: false }),
  ]);
  const list = rows ?? [];
  const fileMap = new Map<string, string>();
  const files = list.map((r) => r.file_path).filter((p): p is string => !!p && !p.startsWith("/"));
  if (files.length) {
    const { data } = await (await (await import("./admin.server")).admin()).storage.from(BUCKET).createSignedUrls(files, 60 * 60 * 24);
    data?.forEach((d) => d.path && d.signedUrl && fileMap.set(d.path, d.signedUrl));
  }
  const covers = list.map((r) => r.cover_path).filter((p): p is string => !!p && !p.startsWith("/"));
  const urlMap = new Map<string, string>();
  if (covers.length) {
    const { data } = await (await (await import("./admin.server")).admin()).storage.from(BUCKET).createSignedUrls(covers, 60 * 60 * 24);
    data?.forEach((d) => d.path && d.signedUrl && urlMap.set(d.path, d.signedUrl));
  }
  const catalogs: CatalogItem[] = list.map((r) => ({
    id: r.id,
    title: r.title,
    description: r.description,
    keywords: r.keywords,
    category_id: r.category_id,
    language: r.language,
    page_count: r.page_count,
    created_at: r.created_at,
    cover_url: r.cover_path ? (r.cover_path.startsWith("/") ? r.cover_path : (urlMap.get(r.cover_path) ?? null)) : null,
    file_url: r.file_path.startsWith("/") ? r.file_path : (fileMap.get(r.file_path) ?? null),
  }));
  return { categories: cats ?? [], catalogs };
});

export const searchCatalogs = createServerFn({ method: "POST" })
  .inputValidator((d: { q: string }) => ({ q: String(d.q ?? "").slice(0, 200) }))
  .handler(async ({ data }) => {
    if (!data.q.trim()) return [] as string[];
    const { bundledLibrary } = await import("./bundled-library.server");
    const bundled = bundledLibrary();
    if (bundled) return bundled.search(data.q);
    const { publicLibraryClient } = await import("./library-specs.server");
  const sb = publicLibraryClient();
    const { data: rows } = await sb.rpc("search_catalogs", { q: data.q });
    return (rows ?? []).map((r) => r.id);
  });

export const getCatalog = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => ({ id: String(d.id) }))
  .handler(async ({ data }) => {
    const { bundledLibrary } = await import("./bundled-library.server");
    const bundled = bundledLibrary();
    if (bundled) return bundled.get(data.id);
    const { publicLibraryClient } = await import("./library-specs.server");
  const sb = publicLibraryClient();
    const { data: row } = await sb.from("catalogs").select("*, categories(name)").eq("id", data.id).maybeSingle();
    if (!row) return null;
    if (row.file_path.startsWith("/")) {
      return {
        id: row.id, title: row.title, description: row.description, language: row.language,
        category: (row.categories as { name: string } | null)?.name ?? null,
        page_count: row.page_count, file_url: row.file_path, download_url: row.file_path,
      };
    }
    const { data: file } = await (await (await import("./admin.server")).admin()).storage.from(BUCKET).createSignedUrl(row.file_path, 60 * 60 * 6);
    const { data: dl } = await (await (await import("./admin.server")).admin()).storage
      .from(BUCKET)
      .createSignedUrl(row.file_path, 60 * 60 * 6, { download: `${row.title}.pdf` });
    return {
      id: row.id,
      title: row.title,
      description: row.description,
      language: row.language,
      category: (row.categories as { name: string } | null)?.name ?? null,
      page_count: row.page_count,
      file_url: file?.signedUrl ?? null,
      download_url: dl?.signedUrl ?? null,
    };
  });

/* ---------- Assistant ---------- */

export const askAssistant = createServerFn({ method: "POST" })
  .inputValidator((d: { messages: import("./messages").Msg[] }) => cleanMsgs(d))
  .handler(async ({ data }) => {
    const { runAssistant } = await import("./assistant.server");
    const { getRequest } = await import("@tanstack/react-start/server");
    return runAssistant(data, new URL(getRequest().url).origin);
  });

/* ---------- Admin ---------- */

export const verifyAdmin = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => d)
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    return { ok: true };
  });

export const createUploadUrls = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string }) => d)
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    const { publicLibraryClient } = await import("./library-specs.server");
    const sb = publicLibraryClient();
    const id = crypto.randomUUID();
    const filePath = `files/${id}.pdf`;
    const coverPath = `covers/${id}.jpg`;
    const [f, c] = await Promise.all([
      (await (await import("./admin.server")).admin()).storage.from(BUCKET).createSignedUploadUrl(filePath),
      (await (await import("./admin.server")).admin()).storage.from(BUCKET).createSignedUploadUrl(coverPath),
    ]);
    if (f.error || c.error) throw new Error("تعذر تجهيز الرفع");
    return { filePath, coverPath, fileToken: f.data.token, coverToken: c.data.token };
  });

export const saveCatalog = createServerFn({ method: "POST" })
  .inputValidator(
    (d: {
      code: string;
      title: string;
      description: string;
      keywords: string;
      category_id: string | null;
      language?: string;
      file_path: string;
      cover_path: string | null;
      page_count: number;
      pages: { page: number; content: string }[];
    }) => d,
  )
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    const sb = await admin();
    const { data: row, error } = await sb
      .from("catalogs")
      .insert({
        title: data.title,
        description: data.description,
        keywords: data.keywords,
        category_id: data.category_id || null,
        language: data.language === "en" ? "en" : "ar",
        file_path: data.file_path,
        cover_path: data.cover_path,
        page_count: data.page_count,
      })
      .select("id")
      .single();
    if (error) throw new Error(error.message);
    const rows: { catalog_id: string; page: number; content: string }[] = [];
    for (const p of data.pages) {
      const text = p.content.replace(/\s+/g, " ").trim();
      for (let i = 0; i < text.length; i += 1200) {
        rows.push({ catalog_id: row.id, page: p.page, content: text.slice(Math.max(0, i - 150), i + 1200) });
      }
    }
    const inserted: { id: string; page: number; content: string }[] = [];
    for (let i = 0; i < rows.length; i += 500) {
      const { data: ins } = await sb.from("catalog_chunks").insert(rows.slice(i, i + 500)).select("id,page,content");
      inserted.push(...(ins ?? []));
    }
    // Meaning-based index for the new catalog (best effort; search still works without it).
    try {
      const sem = await import("@/lib/catalog/semantic.server");
      for (let i = 0; i < inserted.length; i += 40) {
        const batch = inserted.slice(i, i + 40);
        const vecs = await sem.embed(batch.map((c) => `${data.title} | page ${c.page}\n${c.content.slice(0, 6000)}`));
        await Promise.all(batch.map((c, j) => sb.from("catalog_chunks").update({ embedding: sem.toVector(vecs[j]!) }).eq("id", c.id)));
      }
      const doc = `${data.title}\n${data.keywords}\n${data.description}\n${inserted.slice(0, 3).map((c) => c.content).join("\n").slice(0, 6000)}`;
      const [pv] = await sem.embed([doc]);
      await sb.from("catalog_profiles").insert({
        catalog_id: row.id,
        summary_en: data.description,
        summary_ar: data.description,
        specs: { product_type: "", models: [], summary_en: data.description, specs: [] },
        embedding: sem.toVector(pv!),
      });
    } catch (e) {
      console.error("semantic index", e);
    }
    return { id: row.id, chunks: rows.length };
  });

export const deleteCatalog = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; id: string }) => d)
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    const sb = await admin();
    const { data: row } = await sb.from("catalogs").select("file_path,cover_path").eq("id", data.id).single();
    if (row) {
      await (await (await import("./admin.server")).admin()).storage.from(BUCKET).remove([row.file_path, ...(row.cover_path ? [row.cover_path] : [])]);
    }
    await sb.from("catalogs").delete().eq("id", data.id);
    return { ok: true };
  });

export const addCategory = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; name: string }) => d)
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    const sb = await admin();
    await sb.from("categories").insert({ name: data.name.trim() });
    return { ok: true };
  });

export const deleteCategory = createServerFn({ method: "POST" })
  .inputValidator((d: { code: string; id: string }) => d)
  .handler(async ({ data }) => {
    const { checkCode, admin } = await import("./admin.server");
    await checkCode(data.code);
    const sb = await admin();
    await sb.from("categories").delete().eq("id", data.id);
    return { ok: true };
  });
