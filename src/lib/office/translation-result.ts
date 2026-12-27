import { z } from "zod";
/** Do not accept partial or mismatched translations as completed documents. */
export function parseTranslations(text: string, count: number, completed: boolean) {
 if (!completed) throw new Error("Incomplete translation");
 const result = z.object({ translations: z.array(z.string()) }).parse(JSON.parse(text));
 if (result.translations.length !== count) throw new Error("Translation count mismatch");
 return result.translations;
}
