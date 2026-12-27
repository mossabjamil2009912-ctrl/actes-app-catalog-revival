import { createHash, timingSafeEqual } from "node:crypto";
import { sealSession, useSession as getQuoteSession } from "@tanstack/react-start/server";

export type AccessMode = "user" | "admin";
type QuoteSession = {
  mode?: AccessMode;
  quoteIds?: string[];
  teamId?: string;
  deviceId?: string;
  teamPasswordVersion?: string;
  customer?: boolean;
  phone?: string;
  contactPhone?: string;
  supportSince?: string;
  name?: string;
};

export function passwordMatches(input: string, expected: string | undefined): boolean {
  if (!expected) return false;
  return timingSafeEqual(
    createHash("sha256").update(input).digest(),
    createHash("sha256").update(expected).digest(),
  );
}

function quoteSessionConfig(secret: string | undefined) {
  if (!secret || secret.length < 32) throw new Error("تعذر الدخول الآن");
  return {
    name: "actes-quote-access",
    password: secret,
    maxAge: 60 * 60 * 24 * 7,
    cookie: { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" },
  };
}

export function quoteSession(secret: string | undefined) {
  return getQuoteSession<QuoteSession>(quoteSessionConfig(secret));
}

// Export only encrypted quote-user sessions, never administrator sessions.
export async function sealQuoteUserSession(secret: string | undefined) {
  const session = await quoteSession(secret);
  return session.data.mode === "user" && (session.data.teamId || session.data.customer)
    ? sealSession(quoteSessionConfig(secret))
    : "";
}

export async function requireQuoteAccess(
  pw: string,
  adminPassword: string | undefined,
  secret: string | undefined,
) {
  const { staffAccess } = await import("@/lib/app-gate.server");
  if (await staffAccess(pw, adminPassword)) return { mode: "admin" as const, session: null };
  let session = await quoteSession(secret);
  if (session.data.mode === "user" && session.data.customer)
    return { mode: "user" as const, session };
  if (session.data.mode !== "user" || !session.data.teamId) {
    const { restoreTeamSession } = await import("./team-access.server");
    if (await restoreTeamSession(secret)) session = await quoteSession(secret);
  }
  if (session.data.mode !== "user" || !session.data.teamId) throw new Error("غير مصرح بالدخول");
  const { teamSessionActive } = await import("@/lib/desk/team-access.server");
  if (!(await teamSessionActive(session.data.teamId, session.data.teamPasswordVersion))) {
    await session.clear();
    throw new Error("غير مصرح بالدخول");
  }
  return { mode: "user" as const, session };
}
