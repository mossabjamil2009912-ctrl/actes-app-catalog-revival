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
