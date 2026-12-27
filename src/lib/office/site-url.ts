/** Always resolve office links against the origin hosting this project. */
export function getOfficeUrl(origin: string) { return new URL("/office", origin).href; }
