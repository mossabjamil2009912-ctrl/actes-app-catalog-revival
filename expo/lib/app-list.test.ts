import { describe, expect, test } from "bun:test";

import { getPhoneApp, linkAction, phoneApps, phoneAppUrl, phoneGateUrl } from "./app-list";

describe("phone app list", () => {
  test("site apps open on actes.app, fresh", () => {
    const desk = getPhoneApp("conversation-compass-customer-trails");
    expect(desk).toBeDefined();
    expect(phoneAppUrl(desk!, 42)).toBe("https://actes.app/desk?v=42&sw=off");
  });

  test("the external screen app keeps its own address", () => {
    const portal = phoneApps.find((app) => app.icon === "portal")!;
    expect(new URL(phoneAppUrl(portal, 1)).hostname).toBe("swift-app-downloads-hub.lovable.app");
  });

  test("the entry-code page opens on actes.app and never counts as a return to the list", () => {
    expect(phoneGateUrl(7)).toBe("https://actes.app/gate?v=7&sw=off");
    expect(linkAction(phoneGateUrl(7))).toBe("stay");
  });

  test("links: WhatsApp and phone leave, the site root returns to the list, pages stay", () => {
    expect(linkAction("https://wa.me/967770000000")).toBe("leave-app");
    expect(linkAction("tel:+967770000000")).toBe("leave-app");
    expect(linkAction("whatsapp://send?phone=1")).toBe("leave-app");
    expect(linkAction("https://actes.app/")).toBe("back-to-list");
    expect(linkAction("https://actes.app/customer?v=1")).toBe("stay");
    expect(linkAction("blob:https://actes.app/abc")).toBe("stay");
    expect(linkAction("https://example.com/")).toBe("stay");
  });
});
