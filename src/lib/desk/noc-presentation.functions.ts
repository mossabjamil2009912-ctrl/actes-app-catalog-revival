import { createServerFn } from "@tanstack/react-start";
import { nocPresentationPatchSchema } from "@/lib/desk/noc-presentation";
export const getNocPresentation = createServerFn({ method: "GET" }).handler(async () => {
  const { readNocPresentation } = await import("@/lib/desk/noc-presentation.server");
  return readNocPresentation();
});
/** Shared appearance is readable publicly; only a verified editor may save. */
export const saveNocPresentation = createServerFn({ method: "POST" })
  .inputValidator((input) => nocPresentationPatchSchema.parse(input))
  .handler(async ({ data }) => {
    const { requireNocEditor } = await import("@/lib/desk/noc-edit.server");
    await requireNocEditor();
    const { writeNocPresentation } = await import("@/lib/desk/noc-presentation.server");
    return writeNocPresentation(data);
  });
