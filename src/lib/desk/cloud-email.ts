import { cloudEmail } from "@/lib/desk/actes-cloud";

export type CloudSignedInUser = { id: string; email?: string | undefined; name?: string | undefined };

const clean = (value: string | undefined, max: number) => (value ?? "").trim().slice(0, max);

/** The Cloud profile a signed-in account starts with; null when the sign-in carries no usable email. */
export function cloudProfileFor(user: CloudSignedInUser) {
  const email = user.email ? cloudEmail(user.email) : null;
  if (!user.id || !email) return null;
  const fallback = email.split("@")[0] || "ACTES";
  const name = clean(user.name, 80);
  const shown = name.length >= 2 ? name : fallback;
  return {
    id: user.id,
    email,
    username: shown.slice(0, 50),
    display_name: shown,
    account_type: "owner" as const,
  };
}
