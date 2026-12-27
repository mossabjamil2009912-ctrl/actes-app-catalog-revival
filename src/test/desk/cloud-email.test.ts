import { describe, expect, it } from "vitest";
import { cloudProfileFor } from "@/lib/desk/cloud-email";

describe("ACTES Cloud account profile", () => {
  it("starts an owner profile from the signed-in email and name", () => {
    expect(cloudProfileFor({ id: "u1", email: " Owner@Example.com ", name: "Sufyan Gamil" })).toEqual({
      id: "u1",
      email: "owner@example.com",
      username: "Sufyan Gamil",
      display_name: "Sufyan Gamil",
      account_type: "owner",
    });
  });
  it("falls back to the email name when the account has no name", () => {
    expect(cloudProfileFor({ id: "u1", email: "sufyan@example.com" })?.display_name).toBe("sufyan");
  });
  it("refuses a sign-in without an email", () => {
    expect(cloudProfileFor({ id: "u1" })).toBeNull();
    expect(cloudProfileFor({ id: "u1", email: "not-an-email" })).toBeNull();
  });
});
