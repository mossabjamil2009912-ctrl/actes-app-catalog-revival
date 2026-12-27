import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getAppGate = createServerFn({ method: "GET" }).handler(async () => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "private, no-store");
  const { withoutDatabase } = await import("./preview-mode");
  if (withoutDatabase()) return { unlocked: true };
  const { appUnlocked } = await import("./app-gate.server");
  return { unlocked: await appUnlocked().catch(() => false) };
});

export const unlockAppGate = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ code: z.string().min(1).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { unlockApp } = await import("./app-gate.server");
    return unlockApp(data.code);
  });
