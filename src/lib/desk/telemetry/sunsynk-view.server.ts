import { accountStationView, sumKwh } from "@/lib/desk/telemetry/account-view.server";
import { sunsynkDeviceCards, sunsynkNumber } from "@/lib/desk/telemetry/sunsynk-data";
import type { Range } from "@/lib/desk/telemetry/solis.server";

/** Called only after stationView verifies access. */
export async function sunsynkView(
  systemId: string,
  stationId: string,
  part: "overview" | "chart" | "devices" | "alarms",
  range: Range,
  date: string,
) {
  const S = await import("@/lib/desk/telemetry/sunsynk.server");
  return accountStationView(systemId, part, range, date, {
    devices: async () => sunsynkDeviceCards(await S.sunsynkInverters(stationId), Date.now()),
    reading: () => S.sunsynkStationReading(stationId),
    totalKwh: async () => sumKwh((await S.sunsynkInverters(stationId)).map((i) => sunsynkNumber(i["etotal"]))),
  });
}
