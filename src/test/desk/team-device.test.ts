import { describe, expect, it } from "vitest";
import { approvedTeamDevice } from "@/lib/desk/team-device";
const now = Date.parse("2026-12-24T12:00:00Z");
const device = { id: "device-a", team_id: "member-a", status: "approved", expires_at: "2027-01-01T00:00:00Z" };
describe("team device approval", () => {
  it("opens only an approved device for its own member", () => expect(approvedTeamDevice(device, "member-a", now)).toBe(true));
  it.each(["pending", "rejected", "revoked"])("blocks %s devices", status => expect(approvedTeamDevice({ ...device, status }, "member-a", now)).toBe(false));
  it("blocks another member's device", () => expect(approvedTeamDevice(device, "member-b", now)).toBe(false));
  it("blocks unapproved new devices", () => expect(approvedTeamDevice(null, "member-a", now)).toBe(false));
  it("blocks an expired approval", () => expect(approvedTeamDevice({ ...device, expires_at: "2026-12-24T12:00:00Z" }, "member-a", now)).toBe(false));
});
