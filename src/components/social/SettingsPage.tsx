import { useState } from "react";
import { useHydrated } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ShieldCheck,
  Clock3,
  KeyRound,
  Info,
  Save,
  ArrowUpLeft,
} from "lucide-react";
import { useLocale } from "./Locale";
import { PlatformIcon } from "./PlatformIcon";
import { CompactPager } from "./CompactPager";
import { platforms } from "@/lib/social/platforms";
import { updateTimezone } from "@/lib/social/workspace.functions";
import type { Workspace } from "@/lib/social/workspace";
export function SettingsPage({ data }: { data: Workspace }) {
  const { t } = useLocale();
  const hydrated = useHydrated();
  return (
    <>
      <div className="page-heading" data-testid="settings" data-ready={hydrated}>
        <div className="eyebrow">
          <span />
          WORKSPACE SETTINGS
        </div>
        <h1>
          {t("مساحة عمل، على طريقتك", "Your workspace. Your way.")}
          <span className="heading-dot">.</span>
        </h1>
        <p>
          {t(
            "الربط الآمن وإعدادات مواعيد النشر.",
            "Secure integrations and publishing time settings.",
          )}
        </p>
      </div>
      {data.roles.includes("admin") ? (
        <AdminSettings data={data} />
      ) : (
        <div className="panel empty-state">
          <ShieldCheck size={38} />
          <h3>{t("سجّل الدخول لفتح الإعدادات", "Settings are for admins only")}</h3>
          <p>
            {t(
              "أدخل كلمة السر لتعديل الربط والتوقيت.",
              "Ask your workspace admin to manage connections or permissions.",
            )}
          </p>
        </div>
      )}
    </>
  );
}
function AdminSettings({ data }: { data: Workspace }) {
  const { t } = useLocale();
  const [timezone, setTimezone] = useState(data.timezone ?? "Asia/Aden");
  const [note, setNote] = useState("");
  const [section, setSection] = useState(0);
  const [apiPage, setApiPage] = useState(0);
  const query = useQueryClient();
  const time = useMutation({ mutationFn: useServerFn(updateTimezone) });
  return (
    <div className="settings-layout">
      <nav className="screen-tabs" aria-label={t("أقسام الإعدادات", "Settings sections")}>
        {[t("التوقيت", "Time"), t("الربط", "Connections")].map((label, index) => (
          <button key={label} className={section === index ? "active" : ""} onClick={() => setSection(index)}>{label}</button>
        ))}
      </nav>
      <section className="panel" hidden={section !== 0}>
        <div className="panel-header">
          <h2>
            <Clock3 size={19} />
            {t("مواعيد النشر", "Publishing time")}
          </h2>
          <span className="badge">UTC+3</span>
        </div>
        <div className="settings-content">
          <label>
            {t("المنطقة الزمنية", "Timezone")}
            <select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
              <option value="Asia/Aden">
                {t("صنعاء، اليمن (UTC+3)", "Sana’a, Yemen (UTC+3)")}
              </option>
              <option value="Asia/Riyadh">{t("الرياض (UTC+3)", "Riyadh (UTC+3)")}</option>
              <option value="Asia/Baghdad">{t("بغداد (UTC+3)", "Baghdad (UTC+3)")}</option>
            </select>
          </label>
          <p>
            {t(
              "تُعرض المواعيد بتوقيت الشركة، وتُحفظ في الخادم بتوقيت UTC.",
              "Dates display in the company timezone and are stored as UTC.",
            )}
          </p>
          <button
            className="button primary"
            disabled={time.isPending}
            onClick={async () => {
              try {
                await time.mutateAsync({ data: { timezone } });
                await query.invalidateQueries({ queryKey: ["workspace"] });
                setNote(t("تم حفظ التوقيت.", "Timezone saved."));
              } catch (error) {
                setNote(error instanceof Error ? error.message : "Save failed");
              }
            }}
          >
            <Save size={15} />
            {t("حفظ التوقيت", "Save timezone")}
          </button>
        </div>
      </section>
      <section className="panel api-settings" hidden={section !== 1}>
        <div className="panel-header">
          <h2>
            <KeyRound size={19} />
            API Settings
          </h2>
          <span className="badge">{t("أسرارك لا تُعرض هنا", "Secrets never display here")}</span>
        </div>
        <div className="settings-content">
          <div className="notice-card">
            <ShieldCheck size={18} />
            <p>
              {t(
                "تُضاف المفاتيح والرموز في بطاقات الربط الآمنة في Lovable، وليس في خانات روابط الحسابات.",
                "Add keys and tokens through Lovable’s secure connection cards, never in account link fields.",
              )}
            </p>
          </div>
          {platforms.slice(apiPage, apiPage + 1).map((p) => (
            <div className="api-row" key={p.id}>
              <PlatformIcon id={p.id} size={20} />
              <div>
                <strong>{p.name}</strong>
                <p>{t(p.needs, p.enNote + " · See the approved integration requirements.")}</p>
              </div>
              <span className="badge">
                {p.mode === "manual"
                  ? t("لا مفاتيح", "No keys")
                  : t("بانتظار الربط", "Awaiting connection")}
              </span>
            </div>
          ))}
          <CompactPager page={apiPage} count={platforms.length} onChange={setApiPage} />
          <div className="scheduler-settings">
            <Info size={18} />
            <div>
              <strong>Inngest</strong>
              <p>
                {t(
                  "تحتاج الجدولة حساب Inngest وربطًا آمنًا ثم نشر التطبيق ومزامنة وظائفه. لا توجد مهام فعّالة الآن.",
                  "Scheduling needs Inngest, a secure connection, publication, and function synchronization. No jobs are active.",
                )}
              </p>
              <a
                href="https://www.inngest.com/"
                target="_blank"
                rel="noreferrer"
                className="text-button"
              >
                {t("موقع الخدمة", "Service website")}
                <ArrowUpLeft size={13} />
              </a>
            </div>
          </div>
        </div>
      </section>
      {note && (
        <div role="status" className="notice-card">
          {note}
        </div>
      )}
    </div>
  );
}
