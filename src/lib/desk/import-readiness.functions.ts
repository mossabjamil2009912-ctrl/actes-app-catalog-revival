import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

/** «مسؤول النظام» only: the app entry code never opens the import readiness check. */
export const checkImportReadiness = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ pw: z.string().max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { adminAccess } = await import("@/lib/app-gate.server");
    if (!adminAccess(data.pw)) throw new Error("كلمة المرور غير صحيحة");
    const { setResponseHeader } = await import("@tanstack/react-start/server");
    setResponseHeader("Cache-Control", "private, no-store");
    const { readImportReadiness } = await import("@/lib/desk/import-readiness.server");
    return readImportReadiness();
  });
