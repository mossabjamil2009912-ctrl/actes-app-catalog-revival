import { useState, type Dispatch, type SetStateAction } from "react";
import { CompactPager } from "./CompactPager";
import { X, Plus, ArrowUpLeft, FileImage } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { getMediaUrl } from "@/lib/social/workspace.functions";
import type { Workspace } from "@/lib/social/workspace";
import type { LocalMedia } from "@/lib/social/composer-media";
import { useLocale } from "./Locale";
type Props = {
  dialog: "link" | "schedule" | "library" | null;
  setDialog: Dispatch<SetStateAction<"link" | "schedule" | "library" | null>>;
  link: string;
  setLink: Dispatch<SetStateAction<string>>;
  setText: Dispatch<SetStateAction<string>>;
  setNotice: Dispatch<SetStateAction<string>>;
  setMedia: Dispatch<SetStateAction<LocalMedia[]>>;
  data: Workspace;
};
export function ComposerDialogs({
  dialog,
  setDialog,
  link,
  setLink,
  setText,
  setNotice,
  setMedia,
  data,
}: Props) {
  const { t } = useLocale();
  const getUrl = useServerFn(getMediaUrl);
  const [page, setPage] = useState(0);
  return (
    <>
      {dialog && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t("خيارات المنشور", "Post options")}
            className="modal"
          >
            <button
              className="modal-close icon-button"
              aria-label={t("إغلاق", "Close")}
              onClick={() => setDialog(null)}
            >
              <X size={20} />
            </button>
            {dialog === "link" ? (
              <>
                <h2>{t("أضف رابطًا", "Add a link")}</h2>
                <label>
                  {t("عنوان الرابط", "Link URL")}
                  <input
                    type="url"
                    value={link}
                    onChange={(e) => setLink(e.target.value)}
                    placeholder="https://"
                    dir="ltr"
                  />
                </label>
                <button
                  className="button primary"
                  onClick={() => {
                    try {
                      const url = new URL(link);
                      if (!["https:", "http:"].includes(url.protocol)) throw new Error();
                      setText((v) => `${v}${v ? "\n" : ""}${url.href}`);
                      setDialog(null);
                      setLink("");
                    } catch {
                      setNotice(
                        t("أدخل رابطًا صالحًا يبدأ بـ https.", "Enter a valid HTTPS link."),
                      );
                    }
                  }}
                >
                  <Plus size={16} />
                  {t("إضافة الرابط", "Add link")}
                </button>
              </>
            ) : dialog === "schedule" ? (
              <>
                <h2>{t("جدولة المنشور", "Schedule your post")}</h2>
                <p>
                  {t(
                    "تحتاج الجدولة اختيار المنطقة الزمنية وربط Inngest ونشر التطبيق ومزامنة مهامه. لم تُجدول أي عملية الآن.",
                    "Scheduling needs a timezone, an Inngest connection, and a published, synchronized app. Nothing has been scheduled.",
                  )}
                </p>
                <a
                  className="button secondary"
                  href="https://www.inngest.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Inngest
                  <ArrowUpLeft size={15} />
                </a>
              </>
            ) : (
              <>
                <h2>{t("مكتبة الوسائط", "Media library")}</h2>
                {data.media.length === 0 ? (
                  <p>
                    {t(
                      "لا توجد ملفات محفوظة بعد. سجّل الدخول وارفع ملفاتك لتظهر هنا.",
                      "No saved files yet. Sign in and upload your files.",
                    )}
                  </p>
                ) : (
                  <div className="library-list">
                    {data.media.slice(page, page + 1).map((m) => (
                      <button
                        key={m.id}
                        onClick={async () => {
                          let result;
                          try { result = await getUrl({ data: { id: m.id } }); }
                          catch { setNotice(t("تعذر تحميل الملف.", "Could not load file.")); return; }
                          setMedia((v) => [
                            ...v,
                            {
                              id: m.id,
                              name: m.name,
                              type: m.mime_type,
                              url: result.url,
                            },
                          ]);
                          setDialog(null);
                        }}
                      >
                        <FileImage size={17} />
                        {m.name}
                        <Plus size={15} />
                      </button>
                    ))}
                    <CompactPager page={page} count={data.media.length} onChange={setPage} />
                  </div>
                )}
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
