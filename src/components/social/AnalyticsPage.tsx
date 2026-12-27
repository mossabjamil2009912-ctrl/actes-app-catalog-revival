import {
  ChartNoAxesCombined,
  FileText,
  CheckCircle2,
  FilePenLine,
  Info,
  Users,
  Eye,
  Heart,
} from "lucide-react";
import type { Workspace } from "@/lib/social/workspace";
import { useLocale } from "./Locale";
export function AnalyticsPage({ data }: { data: Workspace }) {
  const { t } = useLocale();
  const metrics = [
    {
      ar: "إجمالي المنشورات المحفوظة",
      en: "Saved posts",
      value: data.posts.length,
      icon: FileText,
    },
    {
      ar: "منشورات مؤكدة",
      en: "Confirmed posts",
      value: data.posts.filter((p) => p.status === "published").length,
      icon: CheckCircle2,
    },
    {
      ar: "المسودات",
      en: "Drafts",
      value: data.posts.filter((p) => p.status === "draft").length,
      icon: FilePenLine,
    },
  ];
  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">
          <span />
          ANALYTICS
        </div>
        <h1>
          {t("بيانات حقيقية. قرارات أوضح", "Real data. Clearer decisions")}
          <span className="heading-dot">.</span>
        </h1>
        <p>
          {t(
            "لا أرقام تقديرية؛ كل قيمة من مصدرها المتاح.",
            "No estimates. Every value comes from its available source.",
          )}
        </p>
      </div>
      <div className="metrics-grid">
        {metrics.map((m) => (
          <section className="panel metric-card" key={m.en}>
            <m.icon size={21} />
            <span>{t(m.ar, m.en)}</span>
            <strong>{m.value}</strong>
            <small>
              {t("المصدر: سجل التطبيق، حتى آخر 100 منشور", "Source: app history, latest 100 posts")}
            </small>
          </section>
        ))}
      </div>
      <div className="notice-card">
        <Info size={18} />
        <p>
          {t(
            "هذه الأعداد من السجلات المحفوظة فقط، وليست إحصائيات منصات التواصل.",
            "These counts come only from saved records, not social network analytics.",
          )}
        </p>
      </div>
      <section className="panel">
        <div className="panel-header">
          <h2>
            <ChartNoAxesCombined size={19} />
            {t("إحصائيات المنصات", "Platform insights")}
          </h2>
          <span className="badge">{t("بانتظار الربط", "Awaiting connection")}</span>
        </div>
        <div className="unavailable-metrics">
          {[
            { ar: "المشاهدات", en: "Views", icon: Eye },
            { ar: "التفاعلات", en: "Engagement", icon: Heart },
            { ar: "نمو المتابعين", en: "Follower growth", icon: Users },
          ].map((m) => (
            <div key={m.en}>
              <m.icon size={21} />
              <span>{t(m.ar, m.en)}</span>
              <strong>—</strong>
              <small>{t("غير متاح", "Unavailable")}</small>
            </div>
          ))}
        </div>
        <div className="empty-state compact">
          <p>
            {t(
              "تظهر الإحصائيات بعد ربط الحسابات والحصول على صلاحيات قراءتها.",
              "Insights appear after connecting accounts with analytics permissions.",
            )}
          </p>
        </div>
      </section>
    </>
  );
}
