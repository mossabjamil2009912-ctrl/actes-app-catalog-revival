import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { CloudLanguageProvider } from "@/components/desk/CloudLanguage";
import { CloudStationFlow } from "@/components/desk/monitoring/station/CloudStationFlow";
import type { StationOverview } from "@/lib/desk/telemetry/solis.server";
afterEach(cleanup);
const overview = { powerKw: 0, gridKw: -12, genKw: null, batteryKw: -102.4, loadKw: 99.9, soc: 81 } as StationOverview;
const flow = (c: HTMLElement, key: string) => c.querySelector(`[data-station-flow="${key}"]`);
it("draws only measured flows, with battery discharge and grid import directions", () => {
  const { container } = render(<CloudLanguageProvider><CloudStationFlow o={overview} paused={false} /></CloudLanguageProvider>);
  expect(flow(container, "battery")).toHaveAttribute("data-direction", "-1");
  expect(flow(container, "grid")).toHaveAttribute("data-direction", "1");
  expect(flow(container, "load")).toHaveAttribute("data-direction", "1");
  expect(flow(container, "solar")).toHaveAttribute("data-direction", "0");
  expect(flow(container, "solar")?.querySelector(".cloud-flow-dashes")).toBeNull();
  expect(flow(container, "gen")).toBeNull();
  expect(screen.getByText(/^81%/)).toBeInTheDocument();
});
it("shows the generator only when the station reports it", () => {
  const { container } = render(<CloudLanguageProvider><CloudStationFlow o={{ ...overview, genKw: 40 }} paused={true} /></CloudLanguageProvider>);
  expect(flow(container, "gen")).toHaveAttribute("data-direction", "1");
  expect(container.querySelector("svg")).toHaveClass("is-paused");
});
