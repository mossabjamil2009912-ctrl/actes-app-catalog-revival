import { createFileRoute } from "@tanstack/react-router";

// Public catalog file redirect (catalogs are already public in the app); used by the Android app to download files once.
export const Route = createFileRoute("/api/public/catalog/file/$id")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(params.id)) return new Response("Invalid id", { status: 400 });
        const { publicLibraryClient } = await import("@/lib/catalog/library-specs.server");
        const { data: row } = await publicLibraryClient().from("catalogs").select("file_path").eq("id", params.id).maybeSingle();
        if (!row) return new Response("not found", { status: 404 });
        if (row.file_path.startsWith("/")) return new Response(null, { status: 302, headers: { Location: row.file_path } });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data } = await supabaseAdmin.storage.from("catalogs").createSignedUrl(row.file_path, 3600);
        if (!data?.signedUrl) return new Response("unavailable", { status: 502 });
        return new Response(null, { status: 302, headers: { Location: data.signedUrl } });
      },
    },
  },
});
