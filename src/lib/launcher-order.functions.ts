import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const orderInput = z.object({ order: z.array(z.string().min(1).max(100)).max(50) });

export const getLauncherOrder = createServerFn({ method: "GET" }).handler(async () => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "private, no-store");
  const { readLauncherOrder } = await import("./launcher-order.server");
  return { order: await readLauncherOrder().catch(() => [] as string[]) };
});

/** Only a browser that entered the entry code may move the apps. */
export const saveLauncherOrder = createServerFn({ method: "POST" })
  .inputValidator((d) => orderInput.parse(d))
  .handler(async ({ data }) => {
    const { appUnlocked } = await import("./app-gate.server");
    if (!(await appUnlocked().catch(() => false))) return { ok: false };
    const { saveLauncherOrder: save } = await import("./launcher-order.server");
    return { ok: await save(data.order) };
  });

/** The pass /gate hands to the phone app so it can save a new order; empty when this browser is locked. */
export const getLauncherOrderPass = createServerFn({ method: "GET" }).handler(async () => {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "private, no-store");
  const { appUnlocked, mintOrderPass } = await import("./app-gate.server");
  if (!(await appUnlocked().catch(() => false))) return { pass: "" };
  return { pass: mintOrderPass() ?? "" };
});
