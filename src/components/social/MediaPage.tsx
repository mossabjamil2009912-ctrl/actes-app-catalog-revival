import { useState, useEffect } from "react";
import { Images, Download, Plus, FileImage, Video } from "lucide-react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { getMediaUrl } from "@/lib/social/workspace.functions";
import type { Workspace } from "@/lib/social/workspace";
import { useLocale } from "./Locale";
import { CompactPager } from "./CompactPager";
function MediaItem({ item }: { item: Workspace["media"][number] }) {
  const { t } = useLocale();
  const getUrl = useServerFn(getMediaUrl);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => {
    getUrl({ data: { id: item.id } })
      .then((result) => {
        setUrl(result.url);
      })
      .catch(() => setNote(t("تعذر تحميل الملف.", "File unavailable.")));
  }, [item.id, getUrl, t]);
  return (
    <div className="panel media-card">
      <div className="media-card-image">
        {url && item.mime_type.startsWith("image/") ? (
          <img src={url} width={300} height={200} loading="lazy" alt={item.name} />
        ) : item.mime_type.startsWith("video/") ? (
          <Video size={38} />
        ) : (
          <FileImage size={38} />
        )}
      </div>
      <strong>{item.name}</strong>
      <small>
        {(item.size_bytes / 1024 / 1024).toFixed(1)} MB · {item.mime_type}
      </small>
      {url && (
        <a href={url} className="text-button">
          <Download size={14} />
          {t("تنزيل الملف", "Download file")}
        </a>
      )}
      {note && <p>{note}</p>}
    </div>
  );
}
export function MediaPage({ data }: { data: Workspace }) {
  const { t } = useLocale();
  const [page, setPage] = useState(0);
  return (
    <>
      <div className="page-heading">
        <div className="eyebrow">
          <span />
          MEDIA LIBRARY
        </div>
        <div className="heading-row">
          <div>
            <h1>
              {t("محتواك المرئي، دائمًا جاهز", "Your media. Always ready.")}
              <span className="heading-dot">.</span>
            </h1>
            <p>
              {t(
                "ملفات محفوظة بأمان لإعادة استخدامها في منشوراتك.",
                "Securely saved files to reuse in your posts.",
              )}
            </p>
          </div>
          <Link to="/social" className="button primary">
            <Plus size={16} />
            {t("إضافة وسائط", "Add media")}
          </Link>
        </div>
      </div>
      {data.media.length === 0 ? (
        <section className="panel empty-state">
          <Images size={38} />
          <h3>{t("مساحة لأفكارك المرئية", "A space for your visual ideas")}</h3>
          <p>
            {t(
              "ارفع صورك وفيديوهاتك من شاشة إنشاء المنشور، وستظهر هنا.",
              "Upload images and videos from the composer to see them here.",
            )}
          </p>
          <Link to="/social" className="button secondary">
            {t("إنشاء منشور", "Create a post")}
          </Link>
        </section>
      ) : (
        <div className="media-grid">
          {data.media.slice(page, page + 1).map((m) => (
            <MediaItem key={m.id} item={m} />
          ))}
        </div>
      )}
      {data.media.length > 0 && <CompactPager page={page} count={data.media.length} onChange={setPage} />}
    </>
  );
}
