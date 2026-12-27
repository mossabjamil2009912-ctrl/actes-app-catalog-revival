/** Always follows the origin hosting this project; never a saved domain override. */
export function getBaseUrl() { return typeof window === "undefined" ? "" : window.location.origin; }
export function catalogUrl(id: string, origin = getBaseUrl()) { return `${origin}/catalog/${encodeURIComponent(id)}`; }
