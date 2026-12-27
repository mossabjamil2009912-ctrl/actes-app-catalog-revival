import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { apps, getAppById, getAppId, getAppLaunchTarget, getFreshAppUrl } from "@/lib/launcher-apps";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("keeps imported catalogs under the current project domain", () => {
    const catalog = getAppById("catalog-project-compass");
    expect(catalog?.url).toBe("/catalogs");
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/catalogs").at(-1)?.routeId).toBe("/catalogs");
    expect(router.matchRoutes("/catalogs/example.pdf").at(-1)?.routeId).toBe("/catalogs_/$file");
    expect(router.matchRoutes("/catalogs/thumbs/example.webp").at(-1)?.routeId).toBe("/catalogs_/thumbs/$file");
    for (const origin of ["https://old.example", "https://new.example"]) {
      expect(new URL(getFreshAppUrl(catalog!.url, 111), origin).origin).toBe(origin);
    }
  });
  it("keeps customer management and the engineers portal inside the current project domain", () => {
    const engineers = getAppById("sunwise-engineer-networku");
    const customers = getAppById("conversation-compass-customer-trails");
    expect(engineers?.url).toBe("/engineers");
    expect(customers?.url).toBe("/desk");
    expect(new Set(apps.map(getAppId)).size).toBe(7);
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/desk").at(-1)?.routeId).toBe("/desk");
    expect(router.matchRoutes("/engineers").at(-1)?.routeId).toBe("/engineers");
    for (const origin of ["https://old.example", "https://new.example"]) {
      expect(new URL(getFreshAppUrl(engineers!.url, 111), origin).origin).toBe(origin);
      expect(new URL(getFreshAppUrl(customers!.url, 111), origin).origin).toBe(origin);
    }
  });

  it("opens every app, Customer Desk included, in the in-app viewer", () => {
    expect(apps).toHaveLength(7);
    for (const app of apps) {
      expect(getAppLaunchTarget(app)).toEqual({ external: false, appId: getAppId(app) });
    }
  });

  it("stamps every viewer URL with a fresh time and sw=off", () => {
    for (const app of apps) {
      const url = new URL(getFreshAppUrl(app.url, 111), "https://project.example");
      expect(url.origin).toBe(new URL(app.url, "https://project.example").origin);
      expect(url.searchParams.get("v")).toBe("111");
      expect(url.searchParams.get("sw")).toBe("off");
      expect(getFreshAppUrl(app.url, 222)).not.toBe(url.toString());
    }
  });

  it("opens social media inside this project", () => {
    const social = getAppById("actes-social-media");
    expect(social?.name).toBe("مواقع التواصل الاجتماعي");
    expect(social?.url).toBe("/social");
    expect(social && getAppLaunchTarget(social)).toEqual({ external: false, appId: "actes-social-media" });
  });

  it("opens ACTES Cloud on the current domain with a stable launcher ID", () => {
    const cloud = getAppById("actes-cloud");
    expect(cloud?.url).toBe("/cloud");
    expect(cloud && getAppLaunchTarget(cloud)).toEqual({ external: false, appId: "actes-cloud" });
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    expect(router.matchRoutes("/cloud").at(-1)?.routeId).toBe("/cloud");
    for (const origin of ["https://actes.app", "https://new.example"]) {
      expect(new URL(cloud!.url, origin).href).toBe(`${origin}/cloud`);
    }
  });

  it("preserves viewer routes with the original destinations", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
    for (const app of apps) {
      const id = getAppId(app);
      expect(router.matchRoutes(`/app/${id}`).at(-1)?.routeId).toBe("/app/$appId");
      expect(getAppById(id)?.url).toBe(app.url);
    }
    expect(getAppById("unknown-app")).toBeUndefined();
  });
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
