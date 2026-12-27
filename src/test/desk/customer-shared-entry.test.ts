import { describe, expect, it, vi } from "vitest";
import { customerContactSession, readCustomerToken } from "@/lib/desk/customer-link.server";
import { sharedCustomerUrl } from "@/lib/desk/customer-link";
import { Route } from "@/routes/api/public/customer-link";

const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function" || typeof handlers.POST !== "function") throw new Error("Missing POST");
const post = handlers.POST;

describe("shared customer entry", () => {
  it("uses one address without phone, signature or quote answers, on the current domain", () => {
    expect(sharedCustomerUrl("https://actes.app")).toBe("https://actes.app/customer");
    expect(sharedCustomerUrl("https://another.example")).toBe("https://another.example/customer");
  });
  it("normalizes a declared number but never grants a verified phone identity", () => {
    const session = customerContactSession("٧٧٣٥٩٠٩٧٩", ["owned-quote"]);
    expect(session.contactPhone).toBe("+967773590979");
    expect(session).not.toHaveProperty("phone");
    expect(session.quoteIds).toEqual(["owned-quote"]);
  });
  it("rejects invalid contact numbers", () => {
    expect(() => customerContactSession("123")).toThrow("رقم غير صحيح");
  });
  it("issues verified phone entry only to the authenticated bot while public entry stays shared", async () => {
    vi.stubEnv("BOT_INGEST_SECRET", "test-key");
    try {
      for (const phone of ["773590979", "771234567"]) {
        const response = await post({ request: new Request("https://actes.app/api/public/customer-link", {
          method: "POST", headers: { "x-bot-secret": "test-key" }, body: JSON.stringify({ phone }),
        }) } as Parameters<typeof post>[0]);
        if (!(response instanceof Response)) throw new Error("Expected response");
        const result = await response.json();
        const url = new URL(result.url);
        expect(url.pathname).toBe("/customer");
        expect(readCustomerToken(url.searchParams.get("t") ?? "", "test-key")).toBe("967" + phone);
        expect(response.headers.get("Cache-Control")).toBe("no-store");
      }
      const response = await post({ request: new Request("https://actes.app/api/public/customer-link", { method: "POST", body: "{}" }) } as Parameters<typeof post>[0]);
      if (!(response instanceof Response)) throw new Error("Expected response");
      expect(response.status).toBe(401);
    } finally { vi.unstubAllEnvs(); }
  });
});
