import { describe, expect, it } from "vitest";
import { isPhoneApp, isPhoneFrame } from "@/lib/phone-app";

describe("phone app detection", () => {
  it("recognises the ACTES phone app and no ordinary browser", () => {
    expect(isPhoneApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36 ACTESApp/1.0")).toBe(true);
    expect(isPhoneApp("Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36")).toBe(false);
  });
  it("treats only a framed page carrying the preview marker as the phone app", () => {
    expect(isPhoneFrame("?v=1&sw=off&actesPhone=1", true, false)).toBe(true);
    expect(isPhoneFrame("", true, true)).toBe(true);
    expect(isPhoneFrame("?actesPhone=1", false, true)).toBe(false);
    expect(isPhoneFrame("?v=1", true, false)).toBe(false);
  });
});
