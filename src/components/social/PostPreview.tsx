import {
  Image,
  MoreHorizontal,
  Heart,
  MessageCircle,
  Send,
  ThumbsUp,
  Eye,
  CheckCircle2,
} from "lucide-react";
import { useLocale } from "./Locale";
import { PlatformIcon } from "./PlatformIcon";
import { PagedText } from "./PagedText";
import { platforms, type PlatformId } from "@/lib/social/platforms";
export function PostPreview({
  text,
  selected,
  preview,
  onPreview,
  files,
}: {
  text: string;
  selected: PlatformId[];
  preview: PlatformId;
  onPreview: (p: PlatformId) => void;
  files: { url: string; type: string }[];
}) {
  const { t } = useLocale();
  const platform = platforms.find((p) => p.id === preview);
  const LikeIcon = ["facebook", "linkedin", "youtube"].includes(preview) ? ThumbsUp : Heart;
  return (
    <aside className="preview-column">
      <div className="preview-heading">
        <span>
          <Eye size={17} />
          {t("معاينة المنشور", "Post preview")}
        </span>
        <small>{t("معاينة تقريبية", "Approximate preview")}</small>
      </div>
      <div className="preview-platforms">
        {platforms
          .filter((p) => selected.includes(p.id) || p.id === preview)
          .map((p) => (
            <button
              key={p.id}
              aria-label={`${t("معاينة", "Preview")} ${p.name}`}
              className={preview === p.id ? "active" : ""}
              aria-pressed={preview === p.id}
              onClick={() => onPreview(p.id)}
            >
              <PlatformIcon id={p.id} size={18} />
            </button>
          ))}
      </div>
      <div className="social-preview" aria-label={`${t("شكل المنشور على", "Post appearance on")} ${platform?.name ?? preview}`}>
        <div className="social-preview-header">
          <div className="preview-avatar">
            A<span />
          </div>
          <div>
            <strong>ACTES</strong>
            <small>{platform?.name} · {t("معاينة قبل النشر", "Preview before publishing")}</small>
          </div>
          <MoreHorizontal size={19} />
        </div>
        <div className={`preview-content ${text ? "has-text" : ""}`}>
          <PagedText text={text || t("هنا تبدأ قصتك القادمة…", "Your next story starts here…")} />
        </div>
        <div className="preview-image">
          {files[0] ? (
            files[0].type.startsWith("video/") ? (
              <video src={files[0].url} controls preload="metadata" />
            ) : (
              <img
                src={files[0].url}
                alt={t("معاينة المرفق", "Attachment preview")}
                width={400}
                height={300}
              />
            )
          ) : (
            <>
              <div className="image-outline">
                <Image size={28} />
              </div>
              <span>{t("ستظهر الوسائط هنا", "Your media will appear here")}</span>
              <small>
                {t(
                  "أضف صورة أو فيديو لإكمال منشورك",
                  "Add an image or video to complete your post",
                )}
              </small>
            </>
          )}
        </div>
        <div className="preview-engagement" aria-label={t("شكل التفاعل — لا توجد إحصائيات قبل النشر", "Engagement layout — no statistics before publishing")}>
          <span><Eye size={15} /><strong>—</strong><small>{t("مشاهدات", "Views")}</small></span>
          <span><LikeIcon size={15} /><strong>—</strong><small>{t("إعجابات", "Likes")}</small></span>
          <span><MessageCircle size={15} /><strong>—</strong><small>{t("تعليقات", "Comments")}</small></span>
          <span><Send size={15} /><strong>—</strong><small>{t("مشاركات", "Shares")}</small></span>
        </div>
        <p className="preview-caption">
          {t("معاينة تقريبية فقط؛ — تعني أن إحصائيات التفاعل غير متاحة قبل النشر.", "Approximate preview only; — means engagement statistics are unavailable before publishing.")}
        </p>
      </div>
      <div className="publishing-note">
        <div>
          <CheckCircle2 size={18} />
          <strong>{t("نشر واضح، بدون مفاجآت", "Clear publishing. No surprises.")}</strong>
        </div>
        <p>
          {t(
            "سترى نتيجة كل وجهة بشكل مستقل. المنصات اليدوية تحتاج منك إكمال النشر داخل التطبيق.",
            "See each destination’s result separately. Manual destinations need you to finish publishing in the app.",
          )}
        </p>
        <div className="note-legend">
          <span>
            <i className="dot auto" />
            {t("نشر عبر API", "API publishing")}
          </span>
          <span>
            <i className="dot manual" />
            {t("إكمال يدوي", "Manual completion")}
          </span>
        </div>
      </div>
    </aside>
  );
}
