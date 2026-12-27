import connectIcon from "@/assets/actes-engineers-icon.webp.asset.json";
import officeIcon from "@/assets/actes-office-icon.webp.asset.json";
import portalIcon from "@/assets/actes-portal-icon-tech.webp.asset.json";
import catalogIcon from "@/assets/actes-catalog-icon-white.webp.asset.json";
import deskIcon from "@/assets/actes-desk-icon.webp.asset.json";
import socialIcon from "@/assets/actes-social-orbit.webp.asset.json";
import cloudIcon from "@/assets/actes-cloud-icon.webp.asset.json";

export const apps = [
  { id: "conversation-compass-customer-trails", iconImg: deskIcon.url, name: "إدارة العملاء والمبيعات", en: "ACTES Customer Desk", url: "/desk" },
  { id: "sunwise-engineer-networku", iconImg: connectIcon.url, name: "بوابة المهندسين", en: "ACTES Solar Connect", url: "/engineers" },
  { id: "catalog-project-compass", iconImg: catalogIcon.url, name: "الكتالوجات ودليل المنتجات", en: "ACTES Product Catalog", url: "/catalogs" },
  { id: "spark-paper-docs", iconImg: officeIcon.url, name: "أدوات مكتب أكتس", en: "ACTES Office Tools", url: "/office" },
  { iconImg: portalIcon.url, name: "شاشة أكتس", en: "ACTES Customer Portal", url: "https://swift-app-downloads-hub.lovable.app" },
  { id: "actes-cloud", iconImg: cloudIcon.url, name: "ACTES Cloud", en: "ACTES Cloud", url: "/cloud" },
  { id: "actes-social-media", iconImg: socialIcon.url, name: "مواقع التواصل الاجتماعي", en: "ACTES Social Media", url: "/social" },
];

export function getAppId(app: (typeof apps)[number]) {
  if ("id" in app && app.id) return app.id;
  return new URL(app.url).hostname.split(".")[0] ?? "";
}

export function getAppById(id: string) {
  return apps.find((app) => getAppId(app) === id);
}

export function getAppLaunchTarget(app: (typeof apps)[number]) {
  return "openExternal" in app && app.openExternal
    ? { external: true as const, href: app.url, target: "_blank" as const, rel: "noopener noreferrer" }
    : { external: false as const, appId: getAppId(app) };
}

export function getFreshAppUrl(url: string, stamp: number) {
  const relative = url.startsWith("/");
  const fresh = new URL(url, "https://relative.invalid");
  fresh.searchParams.delete("t");
  fresh.searchParams.set("v", String(stamp));
  fresh.searchParams.set("sw", "off");
  return relative ? `${fresh.pathname}${fresh.search}${fresh.hash}` : fresh.toString();
}
