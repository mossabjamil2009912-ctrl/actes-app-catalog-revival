export type TeamDeviceState = { id: string; team_id: string; status: string; expires_at: string };

export function approvedTeamDevice(device: TeamDeviceState | null, teamId: string, now = Date.now()): boolean {
  return Boolean(device && device.team_id === teamId && device.status === "approved" && Date.parse(device.expires_at) > now);
}