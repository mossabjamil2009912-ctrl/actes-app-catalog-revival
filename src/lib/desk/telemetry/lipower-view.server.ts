import { accountStationView, sumKwh } from "@/lib/desk/telemetry/account-view.server";
import { lipowerDeviceCards, lipowerNumber } from "@/lib/desk/telemetry/lipower-data";
import type { Range } from "@/lib/desk/telemetry/solis.server";

/** Called only after stationView verifies access. */
export async function lipowerView(
  systemId: string,
  stationId: string,
  part: "overview" | "chart" | "devices" | "alarms",
  range: Range,
  date: string,
) {
  const L = await import("@/lib/desk/telemetry/lipower.server");
  return accountStationView(systemId, part, range, date, {
    devices: async () => lipowerDeviceCards(await L.lipowerDevices(stationId)),
    reading: () => L.lipowerStationReading(stationId),
    totalKwh: async () =>
      sumKwh((await L.lipowerDevices(stationId)).map((d) => lipowerNumber(d["totalProducedQuantity"]))),
  });
}
