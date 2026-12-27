import { afterEach, describe, expect, it, vi } from "vitest";
import { checkCode } from "@/lib/catalog/admin.server";
import { GATE_PW } from "@/lib/app-gate";

const gate = vi.hoisted(() => ({ unlocked: false }));
vi.mock("@/lib/app-gate.server", () => ({ appUnlocked: async () => gate.unlocked }));

afterEach(() => {
  vi.unstubAllEnvs();
  gate.unlocked = false;
});

describe("catalog administrator protection", () => {
  it("rejects access until the owner configures a code", async () => {
    vi.stubEnv("CATALOG_ADMIN_CODE", "");
    await expect(checkCode("test-code")).rejects.toThrow();
  });
  it("rejects a wrong code and accepts only the configured code", async () => {
    vi.stubEnv("CATALOG_ADMIN_CODE", "test-only-configured-code");
    await expect(checkCode("wrong-code")).rejects.toThrow();
    await expect(checkCode("test-only-configured-code")).resolves.toBeUndefined();
  });
  it("opens for a browser that entered the app entry code, and for no other", async () => {
    vi.stubEnv("CATALOG_ADMIN_CODE", "test-only-configured-code");
    await expect(checkCode(GATE_PW)).rejects.toThrow();
    gate.unlocked = true;
    await expect(checkCode(GATE_PW)).resolves.toBeUndefined();
    await expect(checkCode("wrong-code")).rejects.toThrow();
  });
});
