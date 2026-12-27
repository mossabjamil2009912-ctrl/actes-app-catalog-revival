import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

type Requirements = {
  published_app_url: string;
  phone_app_site_url: string;
  secrets: {
    entered_by_owner: Record<string, string>;
    generated_once: Record<string, string>;
    optional: Record<string, string>;
    from_connections: Record<string, string>;
    provided_by_platform: string[];
  };
  private_storage: string[];
  database_migrations: string[];
  database_tables: string[];
  schedules: { name: string; every: string; path: string }[];
  external_apps_still_linked: string[];
};

const requirements = JSON.parse(readFileSync("setup/requirements.json", "utf8")) as Requirements;
const CODE = /\.(ts|tsx|cjs|js|css|html|webmanifest)$/;

function codeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return path === join("src", "test") || name === "node_modules" || name.startsWith(".") ? [] : codeFiles(path);
    // metro.config.js is the phone bundler's own configuration and reads no app secret.
    return CODE.test(name) && name !== "routeTree.gen.ts" && name !== "metro.config.js" ? [path] : [];
  });
}

// The phone app is part of the same project, so the same rules cover it.
const files = [...codeFiles("src"), ...codeFiles("electron"), ...codeFiles("public"), ...codeFiles("expo")].map((path) => ({
  path,
  text: readFileSync(path, "utf8"),
}));

describe("Standalone project", () => {
  it("uses the official actes.app address in Windows and setup documentation", () => {
    expect(requirements.published_app_url).toBe("https://actes.app");
    const windows = readFileSync("electron/main.cjs", "utf8");
    expect(windows).toContain('const APP_URL = "https://actes.app";');
    for (const path of ["README.md", "SETUP.md", "electron/main.cjs"]) {
      const text = readFileSync(path, "utf8");
      expect(text).toContain("https://actes.app");
      expect(text).not.toContain("https://actes-app-compass.lovable.app");
    }
  });

  it("names no other project's address in the app code", () => {
    const allowed = new Set([
      new URL(requirements.published_app_url).hostname,
      new URL(requirements.phone_app_site_url).hostname,
      ...requirements.external_apps_still_linked,
    ]);
    const found = files.flatMap(({ path, text }) =>
      [...text.matchAll(/[a-z0-9][a-z0-9-]*\.(?:lovable\.app|lovableproject\.com|vercel\.app)|actes\.tech/g)]
        .map((match) => match[0])
        .filter((host) => !allowed.has(host))
        .map((host) => `${path}: ${host}`),
    );
    expect(found).toEqual([]);
  });

  it("opens the phone app on the site address the requirements name", () => {
    const phone = readFileSync(join("expo", "lib", "app-list.ts"), "utf8");
    expect(phone).toContain(`export const SITE_ORIGIN = "${requirements.phone_app_site_url}";`);
  });

  it("lists every secret the code reads in the setup requirements", () => {
    const { secrets } = requirements;
    const listed = new Set([
      ...Object.keys(secrets.entered_by_owner),
      ...Object.keys(secrets.generated_once),
      ...Object.keys(secrets.optional),
      ...Object.keys(secrets.from_connections),
      ...secrets.provided_by_platform,
    ]);
    const used = new Set(
      files.flatMap(({ text }) =>
        [...text.matchAll(/process\.env(?:\.|\[["'])([A-Z][A-Z0-9_]+)/g)].map((match) => match[1] ?? ""),
      ),
    );
    expect([...used].filter((name) => !listed.has(name)).sort()).toEqual([]);
  });

  it("lists every private storage area the code uses", () => {
    const used = new Set(
      files.flatMap(({ text }) =>
        [...text.matchAll(/storage\s*\.from\(\s*["'`]([a-z0-9_-]+)["'`]/g)].map((match) => match[1] ?? ""),
      ),
    );
    expect([...used].filter((name) => !requirements.private_storage.includes(name)).sort()).toEqual([]);
  });

  it("lists every database structure file, in order, in the requirements and the guide", () => {
    const onDisk = readdirSync(join("imports", "schema"))
      .filter((name) => name.endsWith(".sql"))
      .map((name) => name.slice(0, -4))
      .sort();
    expect(requirements.database_migrations).toEqual(onDisk);
    const guide = readFileSync("SETUP.md", "utf8");
    const places = onDisk.map((tag) => guide.indexOf("`" + tag + "`"));
    expect(places.every((at) => at >= 0)).toBe(true);
    expect([...places].sort((a, b) => a - b)).toEqual(places);
  });

  it("lists every table the structure files create", () => {
    const created = new Set<string>();
    for (const tag of requirements.database_migrations) {
      const sql = readFileSync(join("imports", "schema", tag + ".sql"), "utf8");
      for (const match of sql.matchAll(/create\s+table\s+(?:if\s+not\s+exists\s+)?(?:public\.)?"?([a-z_0-9]+)"?/gi))
        created.add(match[1] ?? "");
      for (const match of sql.matchAll(/drop\s+table\s+(?:if\s+exists\s+)?(?:public\.)?"?([a-z_0-9]+)"?/gi))
        created.delete(match[1] ?? "");
    }
    expect(requirements.database_tables).toEqual([...created].sort());
  });

  it("names every secret, private storage area and schedule in the guide", () => {
    const guide = readFileSync("SETUP.md", "utf8");
    const { secrets } = requirements;
    const names = [
      ...Object.keys(secrets.entered_by_owner),
      ...Object.keys(secrets.generated_once),
      ...Object.keys(secrets.optional),
      ...Object.keys(secrets.from_connections),
      ...requirements.private_storage,
      ...requirements.schedules.flatMap((job) => [job.name, job.every, job.path]),
    ];
    expect(names.filter((name) => !guide.includes("`" + name + "`"))).toEqual([]);
  });

  it("schedules station polling every minute", () => {
    expect(requirements.schedules).toEqual([
      { name: "desk-telemetry-poll", every: "* * * * *", path: "/api/public/jobs/telemetry-poll" },
    ]);
  });
});
