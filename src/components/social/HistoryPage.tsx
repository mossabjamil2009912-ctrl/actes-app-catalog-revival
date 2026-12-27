import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { History, Plus, Trash2, FilePenLine, CalendarDays, ChevronDown } from "lucide-react";
import { deleteDraft } from "@/lib/social/workspace.functions";
import type { Workspace } from "@/lib/social/workspace";
import { useLocale } from "./Locale";
import { PlatformIcon } from "./PlatformIcon";
import { CompactPager } from "./CompactPager";
import { PagedText } from "./PagedText";
import { platforms } from "@/lib/social/platforms";
const statusNames: Record<string, [string, string]> = {
  draft: ["مسودة", "Draft"],
  scheduled: ["مجدول", "Scheduled"],
  publishing: ["قيد النشر", "Publishing"],
  published: ["منشور مؤكد", "Published"],
  failed: ["لم يكتمل", "Failed"],
  manual_pending: ["إكمال يدوي مطلوب", "Manual sharing pending"],
  pending_verification: ["يحتاج تحققًا", "Pending verification"],
  cancelled: ["ملغى", "Cancelled"],
};
export function HistoryPage({ data, scheduled = false }: { data: Workspace; scheduled?: boolean }) {
  const { t, locale } = useLocale();
  const [note, setNote] = useState("");
  const [details, setDetails] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const query = useQueryClient();
  const remove = useMutation({ mutationFn: useServerFn(deleteDraft) });
  const posts = scheduled ? data.posts.filter((p) => p.status === "scheduled") : data.posts;
  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">
          <span />
          {scheduled ? "SCHEDULED POSTS" : "POSTS HISTORY"}
        </div>
        <div className="heading-row">
          <div>
            <h1>
              {scheduled
                ? t("محتواك، في الوقت المناسب", "Your content. Right on time.")
                : t("كل منشور له قصة", "Every post has a story")}
              <span className="heading-dot">.</span>
            </h1>
            <p>
              {scheduled
                ? t(
                    "مواعيد النشر الفعلية فقط، دون جدولة وهمية.",
                    "Real publishing schedules. No simulated jobs.",
                  )
                : t(
                    "المسودات ونتائج النشر، بوضوح لكل وجهة.",
                    "Drafts and publishing results, clear for every destination.",
                  )}
            </p>
          </div>
          <Link to="/social" className="button primary">
            <Plus size={16} />
            {t("منشور جديد", "New post")}
          </Link>
        </div>
      </div>
      {scheduled && (
        <div className="notice-card">
          <CalendarDays size={18} />
          <p>
            {t(
              "الجدولة تنتظر ربط Inngest وتحديد التوقيت ونشر التطبيق. لم يُنشأ موعد نشر غير فعّال.",
              "Scheduling awaits Inngest, your timezone, and publication. No inactive schedule has been created.",
            )}
          </p>
        </div>
      )}
      <section className="panel history-panel">
        <div className="panel-header">
          <h2>
            {scheduled
              ? t("المنشورات المجدولة", "Scheduled posts")
              : t("سجل المحتوى", "Content history")}
          </h2>
          <span className="badge">
            {posts.length} {t("منشور", "posts")}
          </span>
        </div>
        {posts.length === 0 ? (
          <div className="empty-state">
            {scheduled ? <CalendarDays size={36} /> : <History size={36} />}
            <h3>
              {scheduled
                ? t("لا توجد منشورات مجدولة", "No scheduled posts")
                : t("قصتك الأولى تبدأ هنا", "Your first story starts here")}
            </h3>
            <p>
              {t(
                "أنشئ محتوى جديدًا وستجده هنا بعد حفظه.",
                "Create new content and it will appear here once saved.",
              )}
            </p>
            <Link to="/social" className="button secondary">
              <Plus size={15} />
              {t("إنشاء منشور", "Create a post")}
            </Link>
          </div>
        ) : (
          <div className="posts-list">
            {posts.slice(Math.min(page, Math.max(0, posts.length - 1)), Math.min(page, Math.max(0, posts.length - 1)) + 1).map((p) => (
              <article key={p.id}>
                <div className="post-row-top">
                  <span className="badge">
                    {t(...(statusNames[p.status] ?? ["غير معروف", "Unknown"]))}
                  </span>
                  <time>
                    {new Date(p.created_at).toLocaleDateString(locale, {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                    })}
                  </time>
                </div>
                <PagedText text={p.content || t("منشور وسائط", "Media post")} />
                <div className="post-row-bottom">
                  <div className="post-platforms">
                    {platforms
                      .filter((platform) => p.platforms.includes(platform.id))
                      .map((platform) => (
                        <PlatformIcon id={platform.id} key={platform.id} size={16} />
                      ))}
                  </div>
                  <div>
                    {p.status === "draft" && (
                      <>
                        <Link className="text-button" to="/social" search={{ draft: p.id }}>
                          <FilePenLine size={14} />
                          {t("تعديل المسودة", "Edit draft")}
                        </Link>
                        <button
                          className="text-button"
                          onClick={async () => {
                            if (!window.confirm(t("حذف المسودة؟", "Delete this draft?"))) return;
                            try {
                              await remove.mutateAsync({ data: { id: p.id } });
                              await query.invalidateQueries({ queryKey: ["workspace"] });
                            } catch (error) {
                              setNote(error instanceof Error ? error.message : "Delete failed");
                            }
                          }}
                        >
                          <Trash2 size={14} />
                          {t("حذف", "Delete")}
                        </button>
                      </>
                    )}
                    {p.status !== "draft" && (
                      <button
                        className="text-button"
                        onClick={() => setDetails(details === p.id ? null : p.id)}
                      >
                        {t("عرض النتائج", "View results")}
                        <ChevronDown size={14} />
                      </button>
                    )}
                  </div>
                </div>
                {details === p.id && (
                  <div className="result-details">
                    {Array.isArray(p.results) &&
                      p.results.map((r, i) =>
                        r &&
                        typeof r === "object" &&
                        !Array.isArray(r) &&
                        typeof r["message"] === "string" ? (
                          <p key={i}>
                            <strong>{typeof r["account"] === "string" ? r["account"] : ""}</strong>{" "}
                            · {r["message"]}
                          </p>
                        ) : null,
                      )}
                    <p>
                      {t(
                        "إعادة الإرسال التلقائي غير متاحة للنتائج الغامضة؛ تحقّق من الوجهة أولًا.",
                        "Do not resend uncertain outcomes before checking the destination.",
                      )}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
      {posts.length > 0 && <CompactPager page={Math.min(page, posts.length - 1)} count={posts.length} onChange={setPage} />}
      {note && (
        <div className="notice-card" role="status">
          {note}
        </div>
      )}
    </>
  );
}
