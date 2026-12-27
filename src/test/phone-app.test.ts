import { describe, expect, it } from "vitest";
import { isPhoneApp } from "@/lib/phone-app";

describe("phone app detection", () => {
  it("recognises the ACTES phone app and no ordinary browser", () => {
    expect(isPhoneApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 ACTESApp/1.0")).toBe(true);
    expect(isPhoneApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")).toBe(false);
  });
});
