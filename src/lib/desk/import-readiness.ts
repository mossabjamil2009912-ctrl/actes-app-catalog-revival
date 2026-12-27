/** Import readiness: compares what this deployment has with setup/requirements.json. Names only, never values. */
export type SetupRequirements = {
  secrets: {
    entered_by_owner: Record<string, string>;
    generated_once: Record<string, string>;
    optional: Record<string, string>;
    from_connections: Record<string, string>;
    provided_by_platform: string[];
  };
  private_storage: string[];
  database_tables: string[];
};

export type ReadinessFacts = {
  /** Secret name → whether it has a value. */
  present: Record<string, boolean>;
  /** False when the team entry code is shorter than 12 characters or equals the administrator password. */
  entryCodeValid: boolean;
  /** Null when the list could not be read. */
  tables: string[] | null;
  buckets: { name: string; public: boolean }[] | null;
  lastPollAt: string | null;
  now: number;
};

export type ReadinessState = "ok" | "missing" | "optional";
export type ReadinessItem = { label: string; state: ReadinessState; note: string };
export type ReadinessGroup = { title: string; items: ReadinessItem[] };
export type ReadinessReport = { ready: boolean; missing: number; groups: ReadinessGroup[] };

/** The scheduled refresh runs every minute, so ten quiet minutes means it is not running. */
export const POLL_STALE_MS = 10 * 60_000;

const secret = (name: string, purpose: string, has: boolean, required: boolean): ReadinessItem => ({
  label: name,
  state: has ? "ok" : required ? "missing" : "optional",
  note: has ? purpose : required ? `ناقص — ${purpose}` : `غير مضاف (اختياري) — ${purpose}`,
});

export function importReadiness(req: SetupRequirements, facts: ReadinessFacts): ReadinessReport {
  const has = (name: string) => facts.present[name] === true;
  const { secrets } = req;

  const owner = Object.entries(secrets.entered_by_owner).map(([name, purpose]) => {
    if (name === "DESK_TEAM_PASSWORD" && has(name) && !facts.entryCodeValid)
      return {
        label: name,
        state: "missing" as const,
        note: "غير صالح — يجب أن يكون 12 حرفًا على الأقل ومختلفًا عن كلمة المسؤول",
      };
    return secret(name, purpose, has(name), true);
  });
  const generated = Object.entries(secrets.generated_once).map(([name, purpose]) =>
    secret(name, purpose, has(name), true),
  );
  const optional = [
    ...Object.entries(secrets.optional),
    ...Object.entries(secrets.from_connections),
  ].map(([name, purpose]) => secret(name, purpose, has(name), false));
  const platform = secrets.provided_by_platform.map((name) =>
    secret(name, "توفّره المنصة تلقائيًا", has(name), !name.endsWith("_PREVIOUS")),
  );

  const storage: ReadinessItem[] = req.private_storage.map((name) => {
    const bucket = facts.buckets?.find((b) => b.name === name);
    if (!facts.buckets) return { label: name, state: "missing", note: "تعذرت قراءة الخزائن" };
    if (!bucket) return { label: name, state: "missing", note: "الخزنة غير موجودة" };
    if (bucket.public) return { label: name, state: "missing", note: "الخزنة عامة ويجب أن تكون خاصة" };
    return { label: name, state: "ok", note: "موجودة وخاصة" };
  });

  const total = req.database_tables.length;
  const absent = facts.tables ? req.database_tables.filter((t) => !facts.tables?.includes(t)) : [];
  const database: ReadinessItem[] = !facts.tables
    ? [{ label: "جداول قاعدة البيانات", state: "missing", note: "تعذرت قراءة قائمة الجداول" }]
    : [
        {
          label: "جداول قاعدة البيانات",
          state: absent.length ? "missing" : "ok",
          note: `${total - absent.length} من ${total} موجودة`,
        },
        ...absent.map((t): ReadinessItem => ({ label: t, state: "missing", note: "الجدول غير موجود — طبّق ملفات الهيكلة" })),
      ];

  const age = facts.lastPollAt ? facts.now - Date.parse(facts.lastPollAt) : NaN;
  const minutes = Math.max(0, Math.round(age / 60_000));
  const polling: ReadinessItem = !Number.isFinite(age)
    ? { label: "جلب قراءات المحطات", state: "missing", note: "لم يعمل الجلب التلقائي بعد — أنشئ الجدولة ثم انشر" }
    : age <= POLL_STALE_MS
      ? { label: "جلب قراءات المحطات", state: "ok", note: `آخر جلب منذ ${minutes} دقيقة` }
      : { label: "جلب قراءات المحطات", state: "missing", note: `متوقف — آخر جلب منذ ${minutes} دقيقة` };

  const groups: ReadinessGroup[] = [
    { title: "مفاتيح يدخلها المالك", items: owner },
    { title: "مفاتيح تُولَّد مرة واحدة", items: generated },
    { title: "مفاتيح المنصة", items: platform },
    { title: "الخزائن الخاصة", items: storage },
    { title: "قاعدة البيانات", items: database },
    { title: "المهام المجدولة", items: [polling] },
    { title: "اختيارية واتصالات", items: optional },
  ];
  const missing = groups.reduce((n, g) => n + g.items.filter((i) => i.state === "missing").length, 0);
  return { ready: missing === 0, missing, groups };
}
