import { cloudEmail } from "@/lib/desk/actes-cloud";

export const CLOUD_PASSWORD_MIN = 8;
export const CLOUD_PASSWORD_MAX = 128;

/** The Cloud profile a new email account starts with; null when the email is not usable. */
export function cloudProfileFor(input: { email: string; name?: string | undefined }) {
  const email = cloudEmail(input.email);
  if (!email) return null;
  const name = (input.name ?? "").trim().slice(0, 80);
  const shown = name.length >= 2 ? name : email.split("@")[0] || "ACTES";
  return {
    email,
    username: shown.slice(0, 50),
    display_name: shown,
    account_type: "owner" as const,
  };
}
