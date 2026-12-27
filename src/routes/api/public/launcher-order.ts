import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";

// Called by the phone app. Reading returns only the order of the app list; saving needs the pass
// that /gate hands out after the entry code, and that pass allows nothing else.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Cache-Control": "no-store",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });
const input = z.object({ order: z.array(z.string().min(1).max(100)).max(50) });

export const Route = createFileRoute("/api/public/launcher-order")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: cors }),
      GET: async () => {
        const { readLauncherOrder } = await import("@/lib/launcher-order.server");
        return json({ order: await readLauncherOrder().catch(() => []) });
      },
      POST: async ({ request }) => {
        const pass = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
        const { orderPassValid } = await import("@/lib/app-gate.server");
        if (!orderPassValid(pass)) return json({ ok: false }, 401);
        const parsed = input.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return json({ ok: false }, 400);
        const { saveLauncherOrder } = await import("@/lib/launcher-order.server");
        const ok = await saveLauncherOrder(parsed.data.order);
        return json({ ok }, ok ? 200 : 400);
      },
    },
  },
});
