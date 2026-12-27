import { normalizeYemeniPhone } from "@/lib/desk/study-sms";

/** Validation never grants access or discloses whether a station belongs to a phone. */
export function cloudPhone(raw: string): string | null {
  return normalizeYemeniPhone(raw);
}
/** Account emails are compared in one lowercase form everywhere; validation grants nothing. */
export function cloudEmail(raw: string): string | null {
  const email = raw.trim().toLowerCase();
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
}
export function isCloudPath(path: string): boolean {
  return path === "/cloud" || path.startsWith("/cloud/");
}
/** Cloud queries must never be persisted, including shared station/chart query keys. */
export function isCloudQuery(key: readonly unknown[]): boolean {
  return key.some((part) => typeof part === "string" && part.startsWith("cloud:"));
}
/** An emailed ACTES Cloud link that landed on the launcher is sent on to its Cloud page, values intact. */
export function cloudEmailLinkPath(pathname: string, hash: string): string | null {
  if (pathname !== "/") return null;
  const values = new URLSearchParams(hash.replace(/^#/, ""));
  if (!values.get("access_token")) return null;
  const type = values.get("type");
  return type === "recovery" ? "/cloud/reset" : type === "signup" ? "/cloud" : null;
}
