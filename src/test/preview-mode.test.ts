import { afterEach, expect, it, vi } from "vitest";
import { withoutDatabase } from "@/lib/preview-mode";

afterEach(() => vi.unstubAllEnvs());

it("steps aside only while no database is connected", () => {
  vi.stubEnv("VITE_SUPABASE_URL", "");
  vi.stubEnv("SUPABASE_URL", "");
  expect(withoutDatabase()).toBe(true);
  vi.stubEnv("SUPABASE_URL", "https://database.example");
  expect(withoutDatabase()).toBe(false);
});
