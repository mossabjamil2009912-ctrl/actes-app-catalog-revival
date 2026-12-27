import { createFileRoute } from "@tanstack/react-router";
import { runAssistant } from "@/lib/catalog/assistant.server";
import { cleanMsgs } from "@/lib/catalog/messages";

const cors = {
  
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type",
};

// Public endpoint so copies of the app hosted elsewhere can use the assistant.
// Only answers questions from public catalog content; returns no private data.
export const Route = createFileRoute("/api/public/catalog/ask")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { headers: cors }),
      POST: async ({ request }) => {
        const origin = request.headers.get("origin");
        if (!origin || origin !== new URL(request.url).origin) return new Response("Forbidden", { status: 403 });
        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return Response.json({ error: "bad request" }, { status: 400, headers: cors });
        }
        let data: ReturnType<typeof cleanMsgs>;
        try { data = cleanMsgs(body); } catch { return Response.json({ error: "invalid messages" }, { status: 400 }); }
        if (!data.messages.length) return Response.json({ error: "empty" }, { status: 400, headers: cors });
        const res = await runAssistant(data, new URL(request.url).origin);
        return Response.json(res, { headers: cors });
      },
    },
  },
});
