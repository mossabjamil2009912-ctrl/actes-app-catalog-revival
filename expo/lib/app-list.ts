// The phone's copy of the ACTES app list. Keep ids, names, order and destinations equal to
// src/lib/launcher-apps.ts; src/test/phone-app-list.test.ts fails when they drift.
// Temporary: the actes.app domain still serves the earlier project; set this back to https://actes.app once the domain is connected here.
export const SITE_ORIGIN = "https://actes-app-catalog-revival.lovable.app";

/** Posted by the site's /gate page once the entry code is accepted; equal to GATE_OPEN_MESSAGE in src/lib/app-gate.ts. */
export const GATE_OPEN_MESSAGE = "actes-gate:open";

/** The site's entry-code page: the phone shows the app list only after it reports the code as accepted. */
export function phoneGateUrl(stamp: number): string {
  return `${SITE_ORIGIN}/gate?v=${stamp}&sw=off`;
}

export const phoneApps = [
  { id: "conversation-compass-customer-trails", icon: "desk", name: "إدارة العملاء والمبيعات", url: "/desk" },
  { id: "sunwise-engineer-networku", icon: "engineers", name: "بوابة المهندسين", url: "/engineers" },
  { id: "catalog-project-compass", icon: "catalogs", name: "الكتالوجات ودليل المنتجات", url: "/catalogs" },
  { id: "spark-paper-docs", icon: "office", name: "أدوات مكتب أكتس", url: "/office" },
  { id: "swift-app-downloads-hub", icon: "portal", name: "شاشة أكتس", url: "https://swift-app-downloads-hub.lovable.app" },
  { id: "actes-cloud", icon: "cloud", name: "ACTES Cloud", url: "/cloud" },
  { id: "actes-social-media", icon: "social", name: "مواقع التواصل الاجتماعي", url: "/social" },
] as const;

export type PhoneApp = (typeof phoneApps)[number];
export type PhoneAppIcon = PhoneApp["icon"];

export function getPhoneApp(id: string | undefined): PhoneApp | undefined {
  return phoneApps.find((app) => app.id === id);
}

/** The address the phone opens: site paths follow SITE_ORIGIN and load fresh, as the web viewer does. */
export function phoneAppUrl(app: PhoneApp, stamp: number): string {
  // Plain string work: the phone's URL class does not implement every browser method.
  const base = app.url.startsWith("/") ? `${SITE_ORIGIN}${app.url}` : app.url;
  return `${base}${base.includes("?") ? "&" : "?"}v=${stamp}&sw=off`;
}

const EXTERNAL_HOSTS = new Set(["wa.me", "api.whatsapp.com", "t.me"]);
const STAY_SCHEMES = new Set(["about", "blob", "data"]);

export type LinkAction = "stay" | "leave-app" | "back-to-list";

/** What a link tapped inside an opened app does: stay in the page, open another phone app, or return to the list. */
export function linkAction(url: string): LinkAction {
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(url)?.[1]?.toLowerCase();
  if (!scheme || STAY_SCHEMES.has(scheme)) return "stay";
  if (scheme !== "https" && scheme !== "http") return "leave-app";
  const match = /^https?:\/\/([^/?#]+)([^?#]*)/i.exec(url);
  const host = match?.[1]?.toLowerCase() ?? "";
  const path = match?.[2] ?? "";
  if (EXTERNAL_HOSTS.has(host)) return "leave-app";
  if (`${scheme}://${host}` === SITE_ORIGIN && (path === "" || path === "/")) return "back-to-list";
  return "stay";
}
