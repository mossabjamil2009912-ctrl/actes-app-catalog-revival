import { createMiddleware } from "@tanstack/react-start";
import { fetchWithQuoteSession, QUOTE_SESSION_HEADER } from "@/lib/desk/quote-session-transport";

// Keep the server-verified user session usable when preview/mobile cookies are blocked.
// The existing session reader verifies the encrypted header; no client identity is trusted.
export const attachQuoteSession = createMiddleware({ type: "function" })
  .client(({ next }) => next({
    ...(typeof window !== "undefined" ? { fetch: fetchWithQuoteSession } : {}),
  }))
  .server(async ({ next }) => {
    const { quoteSession, sealQuoteUserSession } = await import("@/lib/desk/quote-access.server");
    const before = JSON.stringify((await quoteSession(process.env["QUOTE_SESSION_SECRET"])).data);
    const result = await next();
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const after = JSON.stringify((await quoteSession(process.env["QUOTE_SESSION_SECRET"])).data);
    // A slow read must not replace newer ownership from a concurrent save.
    if (before !== after) setResponseHeader(QUOTE_SESSION_HEADER, await sealQuoteUserSession(process.env["QUOTE_SESSION_SECRET"]));
    return result;
  });