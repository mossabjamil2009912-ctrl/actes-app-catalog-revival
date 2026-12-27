/** ACTES Cloud bottom navigation: one fixed list, so a tab never changes place between screens. */
export const CLOUD_NAV = ["stations", "station", "devices", "alarms", "settings"] as const;
export type CloudNavId = (typeof CLOUD_NAV)[number];
export type CloudPart =
  | CloudNavId
  | "add"
  | "share"
  | "support"
  | "account"
  | "reports";

const PARTS: readonly string[] = [...CLOUD_NAV, "add", "share", "support", "account", "reports"];

/** The screen a URL opens: the plant list by default, the plant overview once a plant is chosen. */
export function cloudPart(section: string | undefined, station: string | undefined): CloudPart {
  if (section && PARTS.includes(section)) return section as CloudPart;
  return station ? "station" : "stations";
}

/** The single tab marked as current for a screen. */
export function cloudNavActive(part: CloudPart): CloudNavId {
  if (part === "add") return "stations";
  if (part === "account") return "settings";
  if (part === "support" || part === "reports" || part === "share") return "station";
  return part;
}

/** Screens that show one plant's data and so need a plant in the account. */
export function cloudNeedsStation(part: CloudPart): boolean {
  return !["stations", "add", "settings", "account"].includes(part);
}
