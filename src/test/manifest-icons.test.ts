import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import icon192 from "@/assets/actes-app-icon-192.png.asset.json";
import icon512 from "@/assets/actes-app-icon-512.png.asset.json";
import iconMaskable from "@/assets/actes-app-icon-512-maskable.png.asset.json";

it("points every manifest icon to the live project asset pointers", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8")) as {
    icons: Array<{ src: string; sizes: string; type: string; purpose: string }>;
  };
  expect(manifest.icons).toEqual([
    { src: icon192.url, sizes: "192x192", type: "image/png", purpose: "any" },
    { src: icon512.url, sizes: "512x512", type: "image/png", purpose: "any" },
    { src: iconMaskable.url, sizes: "512x512", type: "image/png", purpose: "maskable" },
  ]);
});