import { describe, expect, it } from "vitest";
import { phoneApps } from "../../expo/lib/app-list";
import { apps, getAppId } from "@/lib/launcher-apps";

describe("phone app list", () => {
  it("matches the launcher's ids, names, order and destinations", () => {
    expect(phoneApps.map(({ id, name, url }) => ({ id, name, url }))).toEqual(
      apps.map((app) => ({ id: getAppId(app), name: app.name, url: app.url })),
    );
  });
});
