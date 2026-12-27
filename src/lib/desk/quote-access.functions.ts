import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { GATE_PW } from "@/lib/app-gate";

export const loginAccess = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        mode: z.enum(["user", "admin"]),
        password: z.string().max(200),
        name: z.string().max(120).optional(),
        phone: z.string().max(40).optional(),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { passwordMatches, quoteSession } = await import("@/lib/desk/quote-access.server");
    if (data.mode === "user") {
      const { enterTeam } = await import("./team-access.server");
      return enterTeam(data.phone ?? "", data.password);
    }
    if (data.password === GATE_PW) {
      // Entry-code browsers get the staff capability per request; their saved team session stays untouched.
      const { appUnlocked } = await import("@/lib/app-gate.server");
      if (!(await appUnlocked())) throw new Error("كلمة المرور غير صحيحة");
      return { mode: data.mode };
    }
    if (!passwordMatches(data.password, process.env["DASHBOARD_PASSWORD"]))
      throw new Error("كلمة المرور غير صحيحة");
    const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
    await session.clear();
    await session.update({ mode: "admin", quoteIds: [] });
    return { mode: data.mode };
  });

/** First administration-path entry on a device: the registered phone, after the app entry code. */
export const linkTeamPhone = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ phone: z.string().min(1).max(40) }).parse(d))
  .handler(async ({ data }) => {
    const { enterTeamByEntryCode } = await import("./team-access.server");
    return enterTeamByEntryCode(data.phone);
  });

export const resumeTeamAccess = createServerFn({ method: "POST" }).handler(async () => {
  const { resumeTeamDevice } = await import("./team-access.server");
  return { linked: await resumeTeamDevice(process.env["QUOTE_SESSION_SECRET"]) };
});

export const getAccess = createServerFn({ method: "GET" }).handler(async () => {
  const { quoteSession } = await import("@/lib/desk/quote-access.server");
  const session = await quoteSession(process.env["QUOTE_SESSION_SECRET"]);
  if (session.data.mode !== "admin") {
    const { restoreTeamSession } = await import("./team-access.server");
    if (await restoreTeamSession(process.env["QUOTE_SESSION_SECRET"])) return { mode: "user" as const };
  }
  if (session.data.mode === "user") {
    const { teamSessionActive } = await import("@/lib/desk/team-access.server");
    if (!session.data.teamId || !(await teamSessionActive(session.data.teamId, session.data.teamPasswordVersion)))
      return { mode: null };
  }
  return { mode: session.data.mode ?? null };
});

export const logoutAccess = createServerFn({ method: "POST" }).handler(async () => {
  const { quoteSession } = await import("@/lib/desk/quote-access.server");
  const { clearRememberedTeamSession } = await import("./team-access.server");
  await (await quoteSession(process.env["QUOTE_SESSION_SECRET"])).clear();
  await clearRememberedTeamSession();
  // Signing out also locks the app on this browser until the entry code is entered again.
  await (await import("@/lib/app-gate.server")).lockApp();
  return { ok: true };
});
