import { createFileRoute } from "@tanstack/react-router";
import { exportHeaders as headers, rejectExportWrite } from "@/lib/catalog/library-specs.server";

// Public, read-only index of published product files. Uses only the public client; no private data.
export const Route = createFileRoute("/api/public/catalog/library-export")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers }),
      POST: rejectExportWrite,
      PUT: rejectExportWrite,
      PATCH: rejectExportWrite,
      DELETE: rejectExportWrite,
      GET: async ({ request }) => {
        const { loadLibraryExport } = await import("@/lib/catalog/library-export.server");
        const body = await loadLibraryExport(new URL(request.url).origin);
        return body ? Response.json(body, { headers }) : Response.json({ error: "unavailable" }, { status: 503, headers });
      },
    },
  },
});
