import { describe, expect, it } from "vitest";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "@/routeTree.gen";
import { getAppById, getFreshAppUrl } from "@/lib/launcher-apps";
import { getOfficeUrl } from "@/lib/office/site-url";
import { parseTranslations } from "@/lib/office/translation-result";
describe("Imported office", () => {
 it("uses the hosting domain and preserves the existing entry ID", () => {
  expect(getAppById("spark-paper-docs")?.url).toBe("/office");
  for (const origin of ["https://old.example", "https://new.example"]) {
   expect(getOfficeUrl(origin)).toBe(origin + "/office");
   expect(new URL(getFreshAppUrl("/office", 111), origin).origin).toBe(origin);
  }
 });
 it("matches every office tool without colliding with catalogs", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });
  expect(router.matchRoutes("/office").at(-1)?.routeId).toBe("/office");
  for (const tool of ["edit", "merge", "split", "organize", "compress", "stamp", "translate", "excel-to-pdf", "pdf-to-excel", "pdf-to-images"]) expect(router.matchRoutes("/office/" + tool).at(-1)?.routeId).toBe("/office_/" + tool);
  expect(router.matchRoutes("/catalogs").at(-1)?.routeId).toBe("/catalogs");
 });
 it("accepts only completed translations with one output per input", () => {
  expect(parseTranslations('{"translations":["Hello","12"]}',2,true)).toEqual(["Hello","12"]);
  expect(()=>parseTranslations('{"translations":["Hello"]}',2,true)).toThrow();
  expect(()=>parseTranslations('{"translations":["Hello"]}',1,false)).toThrow();
 });
});
