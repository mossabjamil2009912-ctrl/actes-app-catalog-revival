import { createFileRoute } from "@tanstack/react-router";
const assets = import.meta.glob<{ default: { url: string } }>("../../public/catalogs/**/*.asset.json", { eager: true });
/** Preserve same-origin archived file URLs without storing full-size binaries in Git. */
export const Route = createFileRoute("/catalogs_/thumbs/$file")({
  server: { handlers: { GET: async ({ params }) => {
    const key = `../../public/catalogs/thumbs/${params.file}.asset.json`;
    const asset = assets[key]?.default;
    if (!asset) return new Response("File not found", { status: 404 });
    return new Response(null, { status: 302, headers: { Location: asset.url, "Cache-Control": "public, max-age=3600" } });
  } } },
});
