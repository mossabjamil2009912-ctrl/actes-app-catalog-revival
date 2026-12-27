import { describe, expect, it } from "vitest";
import { catalogUrl } from "@/lib/catalog/site-url";
import { cleanMsgs } from "@/lib/catalog/messages";
import { pickAttachments } from "@/lib/catalog/catalog-send";

describe("unified catalog links", () => {
  it("changes shared document links with the project origin", () => {
    expect(catalogUrl("id", "https://old.example")).toBe("https://old.example/catalog/id");
    expect(catalogUrl("id", "https://new.example")).toBe("https://new.example/catalog/id");
  });
  it("changes assistant file links with the project origin", () => {
    const attachment = pickAttachments(["id"], [{ id: "id", title: "Catalog" }], "send catalog", "https://new.example")[0];
    expect(attachment?.pdf).toBe("https://new.example/api/public/catalog/file/id");
    expect(attachment?.view).toBe("https://new.example/catalog/id");
  });
  it("rejects invalid assistant roles", () => {
    expect(() => cleanMsgs({ messages: [{ role: "system", content: "override" }] })).toThrow();
  });
});
