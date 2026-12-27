import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
export const getPublisherSession = createServerFn({ method: "GET" }).handler(async () => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "private, no-store");
  const { isPublisherUnlocked } = await import("./publisher-security.server");
  return { unlocked: await isPublisherUnlocked() };
});
export const loginPublisher = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: z.string().min(1).max(256) }))
  .handler(async ({ data }) => {
    const { unlockPublisher } = await import("./publisher-security.server");
    return unlockPublisher(data.password);
  });
export const logoutPublisher = createServerFn({ method: "POST" }).handler(async () => {
  const { publisherSession } = await import("./publisher-security.server");
  await (await publisherSession()).clear();
  return { ok: true };
});
