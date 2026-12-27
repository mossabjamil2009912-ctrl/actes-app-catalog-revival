import { createFileRoute } from "@tanstack/react-router";
import logo from "../../public/actes-logo.png.asset.json";
export const Route = createFileRoute("/actes-logo.png")({
  server: { handlers: { GET: async () => new Response(null, { status: 302, headers: { Location: logo.url, "Cache-Control": "public, max-age=3600" } }) } },
});
