import type { PhoneAppIcon } from "@/lib/app-list";

// Each app's own artwork, the same pictures the actes.app list shows.
export const appIcons: Record<PhoneAppIcon, number> = {
  desk: require("../assets/apps/desk.png"),
  engineers: require("../assets/apps/engineers.png"),
  catalogs: require("../assets/apps/catalogs.png"),
  office: require("../assets/apps/office.png"),
  portal: require("../assets/apps/portal.png"),
  cloud: require("../assets/apps/cloud.png"),
  social: require("../assets/apps/social.png"),
};
