import { createServerFn } from "@tanstack/react-start";

/** Opens ACTES Cloud for the account that just signed in; the browser sends nothing but its sign-in cookie. */
export const cloudAccountEnter = createServerFn({ method: "POST" }).handler(async () => {
  const { getRequest } = await import("@tanstack/react-start/server");
  const { lovable } = await import("@/integrations/lovable.server");
  const { cloudSession } = await import("@/lib/desk/actes-cloud.server");
  const { ensureCloudUser } = await import("@/lib/desk/cloud-email.server");
  const signedIn = await lovable.auth.getClientSession({ request: getRequest() });
  if (!signedIn) throw new Error("سجّل الدخول أولاً");
  const version = await ensureCloudUser(signedIn.user);
  const session = await cloudSession();
  await session.clear();
  await session.update({
    userId: signedIn.user.id,
    userVersion: version,
    verifiedAt: new Date().toISOString(),
  });
  return { ok: true };
});
