import { beforeEach, describe, expect, it, vi } from "vitest";
import { cloudProfileFor } from "@/lib/desk/cloud-email";

type Row = Record<string, unknown>;
const m = vi.hoisted(() => ({
  users: [] as Record<string, unknown>[],
  attempts: [] as string[],
  blocked: false,
  cleared: [] as string[][],
  verify: vi.fn(),
  update: vi.fn(),
  clear: vi.fn(),
}));
vi.mock("@tanstack/react-start", () => ({
  createServerFn: () => ({
    inputValidator: (parse: (d: unknown) => unknown) => ({
      handler: (fn: (arg: { data: unknown }) => unknown) => (arg: { data: unknown }) =>
        fn({ data: parse(arg.data) }),
    }),
  }),
}));
vi.mock("@tanstack/react-start/server", () => ({ getRequestHeader: () => "203.0.113.9" }));
vi.mock("@/lib/desk/actes-cloud.server", () => ({
  cloudSession: async () => ({ id: "browser", data: {}, update: m.update, clear: m.clear }),
}));
vi.mock("@/lib/desk/cloud-password.server", () => ({
  verifyCloudPassword: m.verify,
  hashCloudPassword: async () => `pbkdf2:${"a".repeat(32)}:${"b".repeat(64)}`,
}));
vi.mock("@/lib/desk/db.server", () => ({
  supabaseAdmin: {
    rpc: async (_name: string, args: { _key: string }) => {
      m.attempts.push(args._key);
      return { data: !m.blocked, error: null };
    },
    from: (table: string) => {
      let rows: Row[] = table === "cloud_users" ? m.users : [];
      let patch: Row | null = null;
      const api = {
        select: () => api,
        eq: (key: string, value: unknown) => {
          rows = rows.filter((r) => r[key] === value);
          return api;
        },
        is: (key: string, value: unknown) => {
          rows = rows.filter((r) => (r[key] ?? null) === value);
          return api;
        },
        update: (row: Row) => {
          patch = row;
          return api;
        },
        insert: (row: Row) => {
          const created = { id: "new-user", session_version: 1, ...row };
          m.users.push(created);
          rows = [created];
          return api;
        },
        delete: () => ({
          in: async (_key: string, keys: string[]) => {
            m.cleared.push(keys);
            return { error: null };
          },
        }),
        maybeSingle: async () => {
          if (patch && rows[0]) Object.assign(rows[0], patch);
          return { data: rows[0] ?? null, error: null };
        },
      };
      return api;
    },
  },
}));
import { cloudEmailLogin, cloudEmailRegister } from "@/lib/desk/cloud-email.functions";

const stored = `pbkdf2:${"1".repeat(32)}:${"2".repeat(64)}`;
beforeEach(() => {
  vi.clearAllMocks();
  m.users = [{ id: "u1", email: "owner@example.com", password_hash: stored, session_version: 4 }];
  m.attempts = [];
  m.cleared = [];
  m.blocked = false;
});

describe("ACTES Cloud account profile", () => {
  it("starts an owner profile from the typed email and name", () => {
    expect(cloudProfileFor({ email: " Owner@Example.com ", name: "Sufyan Gamil" })).toEqual({
      email: "owner@example.com",
      username: "Sufyan Gamil",
      display_name: "Sufyan Gamil",
      account_type: "owner",
    });
  });
  it("refuses an unusable email", () => {
    expect(cloudProfileFor({ email: "not-an-email" })).toBeNull();
  });
});

describe("ACTES Cloud email and password sign-in", () => {
  it("opens the account only after the password matches, and gives the attempts back", async () => {
    m.verify.mockResolvedValue(true);
    await cloudEmailLogin({ data: { email: " Owner@Example.com ", password: "correct horse" } });
    expect(m.verify).toHaveBeenCalledWith("correct horse", stored);
    expect(m.update).toHaveBeenCalledWith(expect.objectContaining({ userId: "u1", userVersion: 4 }));
    expect(m.cleared).toEqual([m.attempts]);
  });
  it("answers a wrong password and an unknown email the same way, without opening a session", async () => {
    m.verify.mockResolvedValue(false);
    const wrong = cloudEmailLogin({ data: { email: "owner@example.com", password: "guess" } });
    await expect(wrong).rejects.toThrow("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    const unknown = cloudEmailLogin({ data: { email: "nobody@example.com", password: "guess" } });
    await expect(unknown).rejects.toThrow("البريد الإلكتروني أو كلمة المرور غير صحيحة");
    expect(m.update).not.toHaveBeenCalled();
    expect(m.cleared).toEqual([]);
  });
  it("never opens an account that has no password, even when the check passes", async () => {
    m.users = [{ id: "u1", email: "owner@example.com", password_hash: null, session_version: 1 }];
    m.verify.mockResolvedValue(true);
    await expect(
      cloudEmailLogin({ data: { email: "owner@example.com", password: "anything" } }),
    ).rejects.toThrow("غير صحيحة");
    expect(m.update).not.toHaveBeenCalled();
  });
  it("refuses before looking at the password once the attempts are used up", async () => {
    m.blocked = true;
    await expect(
      cloudEmailLogin({ data: { email: "owner@example.com", password: "correct horse" } }),
    ).rejects.toThrow("محاولات كثيرة");
    expect(m.verify).not.toHaveBeenCalled();
  });
});

describe("ACTES Cloud account creation", () => {
  const input = { name: "Sara Ali", email: "Sara@Example.com", password: "long-enough" };
  it("saves a new account with a hashed password and signs it in", async () => {
    await cloudEmailRegister({ data: input });
    const saved = m.users.find((u) => u["email"] === "sara@example.com");
    expect(saved?.["password_hash"]).toMatch(/^pbkdf2:/);
    expect(saved?.["display_name"]).toBe("Sara Ali");
    expect(JSON.stringify(saved)).not.toContain("long-enough");
    expect(m.update).toHaveBeenCalledWith(expect.objectContaining({ userId: "new-user" }));
  });
  it("refuses an email that already has an account and leaves its password alone", async () => {
    await expect(
      cloudEmailRegister({ data: { ...input, email: "owner@example.com" } }),
    ).rejects.toThrow("مسجل من قبل");
    expect(m.users[0]?.["password_hash"]).toBe(stored);
    expect(m.update).not.toHaveBeenCalled();
  });
  it("refuses a password shorter than 8 characters", () => {
    expect(() => cloudEmailRegister({ data: { ...input, password: "short" } })).toThrow();
  });
});
