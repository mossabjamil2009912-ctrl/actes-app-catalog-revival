import { describe, expect, it } from "vitest";

import { apps } from "@/lib/launcher-apps";

describe("Launcher app order", () => {
  it("puts Solar Connect second and Social Media last", () => {
    const names = apps.map((app) => app.name);

    expect(names).toEqual([
      "إدارة العملاء والمبيعات",
      "بوابة المهندسين",
      "الكتالوجات ودليل المنتجات",
      "أدوات مكتب أكتس",
      "شاشة أكتس",
      "ACTES Cloud",
      "مواقع التواصل الاجتماعي",
    ]);
    expect(names[1]).toBe("بوابة المهندسين");
    expect(names.at(-1)).toBe("مواقع التواصل الاجتماعي");
  });
});
