import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("associates the launcher with the uploaded Android package and signing certificate", () => {
  const links: unknown = JSON.parse(
    readFileSync("public/.well-known/assetlinks.json", "utf8"),
  );
  expect(links).toEqual([
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: "app.actes.twa",
        sha256_cert_fingerprints: [
          "69:5E:E2:4C:57:DF:CB:1C:C8:DF:D0:E6:48:D6:91:FC:BB:A2:9A:26:F0:F4:27:7B:53:D6:76:BC:05:72:56:FD",
        ],
      },
    },
  ]);
});