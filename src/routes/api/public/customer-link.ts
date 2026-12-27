import { createFileRoute } from "@tanstack/react-router";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
import { quoteStateSchema } from "@/lib/desk/customer-quote-engine";

// Called only by the authenticated WhatsApp bot to enter with its known phone.
export const Route = createFileRoute("/api/public/customer-link")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const got = Buffer.from(request.headers.get("x-bot-secret") ?? "");
        const exp = Buffer.from(process.env["BOT_INGEST_SECRET"] ?? "");
        if (!exp.length || got.length !== exp.length || !timingSafeEqual(got, exp))
          return new Response("Unauthorized", { status: 401 });
        let raw: {
          phone: string;
          state?: import("@/lib/desk/customer-quote-engine").QuoteState | undefined;
        };
        try {
          raw = z
            .object({ phone: z.string().max(30), state: quoteStateSchema.optional() })
            .parse(await request.json());
        } catch {
          return new Response("Bad JSON", { status: 400 });
        }
        const { normalizeYemeniPhone } = await import("@/lib/desk/study-sms");
        const phone = normalizeYemeniPhone(String(raw.phone ?? ""));
        if (!phone) return Response.json({ error: "invalid phone" }, { status: 400 });
        const { botCustomerUrl } = await import("@/lib/desk/customer-link.server");
        const url = botCustomerUrl(new URL(request.url).origin, phone, process.env["BOT_INGEST_SECRET"]);
        return Response.json({ url }, { headers: { "Cache-Control": "no-store" } });
      },
    },
  },
});
