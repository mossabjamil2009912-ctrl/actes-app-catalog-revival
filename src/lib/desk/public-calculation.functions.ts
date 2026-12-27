import { createServerFn } from "@tanstack/react-start";

export const enterPublicCalculation = createServerFn({ method: "POST" }).handler(async () => {
  const { publicCalculationSession } = await import("./public-calculation.server");
  const session = await publicCalculationSession();
  await session.update({ enabled: true });
  return { ok: true };
});