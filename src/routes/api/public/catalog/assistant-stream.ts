import { createFileRoute } from "@tanstack/react-router";
import { streamAssistant } from "@/lib/catalog/assistant.server";
import { cleanMsgs } from "@/lib/catalog/messages";

// Public streaming endpoint: answers only from public catalog content; returns no private data.
export const Route = createFileRoute("/api/public/catalog/assistant-stream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (!origin || origin !== new URL(request.url).origin) return new Response("Forbidden", { status: 403 });
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "bad request" }, { status: 400 });
        }
        let data: ReturnType<typeof cleanMsgs>;
        try { data = cleanMsgs(body); } catch { return Response.json({ error: "invalid messages" }, { status: 400 }); }
        if (!data.messages.length) return Response.json({ error: "empty" }, { status: 400 });
        const { stream, catalogs } = await streamAssistant(data, new URL(request.url).origin);
        return new Response(stream, {
          headers: {
            "content-type": "text/plain; charset=utf-8",
            "cache-control": "no-cache",
            "x-catalogs": encodeURIComponent(JSON.stringify(catalogs)),
            "access-control-expose-headers": "x-catalogs",
          },
        });
      },
    },
  },
});
