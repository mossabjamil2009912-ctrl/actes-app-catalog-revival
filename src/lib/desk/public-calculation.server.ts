import { useSession, setResponseHeader } from "@tanstack/react-start/server";
import { requireQuoteAccess } from "./quote-access.server";

// Separate from customer/team/admin sessions: this capability permits calculation reads only.
export function publicCalculationSession() {
  const secret = process.env["QUOTE_SESSION_SECRET"];
  if (!secret || secret.length < 32) throw new Error("تعذر فتح الحاسبة الآن");
  return useSession<{ enabled?: boolean }>({
    name: "actes-public-calculation", password: secret, maxAge: 60 * 60 * 24,
    cookie: { httpOnly: true, secure: true, sameSite: "none", path: "/" },
  });
}

export async function requireCalculationAccess(pw: string) {
  setResponseHeader("Cache-Control", "private, no-store");
  const { staffAccess } = await import("@/lib/app-gate.server");
  if (!(await staffAccess(pw))) {
    const session = await publicCalculationSession();
    if (session.data.enabled) return { mode: "user" as const };
  }
  return requireQuoteAccess(pw, process.env["DASHBOARD_PASSWORD"], process.env["QUOTE_SESSION_SECRET"]);
}