import { describe, expect, test } from "bun:test";

import { getPhoneApp, linkAction, phoneApps, phoneAppUrl, phoneGateUrl, SITE_ORIGIN } from "./app-list";

describe("phone app list", () => {
  test("site apps open on the site address, fresh", () => {
    const desk = getPhoneApp("conversation-compass-customer-trails");
    expect(desk).toBeDefined();
    expect(phoneAppUrl(desk!, 42)).toBe(`${SITE_ORIGIN}/desk?v=42&sw=off`);
  });

  test("the external screen app keeps its own address", () => {
    const portal = phoneApps.find((app) => app.icon === "portal")!;
    expect(new URL(phoneAppUrl(portal, 1)).hostname).toBe("swift-app-downloads-hub.lovable.app");
  });

  test("the entry-code page opens on the site address and never counts as a return to the list", () => {
    expect(phoneGateUrl(7)).toBe(`${SITE_ORIGIN}/gate?v=7&sw=off`);
    expect(linkAction(phoneGateUrl(7))).toBe("stay");
  });

  test("links: WhatsApp and phone leave, the site root returns to the list, pages stay", () => {
    expect(linkAction("https://wa.me/967770000000")).toBe("leave-app");
    expect(linkAction("tel:+967770000000")).toBe("leave-app");
    expect(linkAction("whatsapp://send?phone=1")).toBe("leave-app");
    expect(linkAction(`${SITE_ORIGIN}/`)).toBe("back-to-list");
    expect(linkAction(`${SITE_ORIGIN}/customer?v=1`)).toBe("stay");
    expect(linkAction(`blob:${SITE_ORIGIN}/abc`)).toBe("stay");
    expect(linkAction("https://example.com/")).toBe("stay");
  });
});
