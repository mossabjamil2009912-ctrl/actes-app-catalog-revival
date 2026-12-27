import { useEffect, useState, useRef } from "react";
import { useHydrated } from "@tanstack/react-router";
import type { LocalMedia } from "@/lib/social/composer-media";
import { WritingAssistant } from "./WritingAssistant";
import { ComposerDialogs } from "./ComposerDialogs";
import { CompactPager } from "./CompactPager";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  ImagePlus,
  Video,
  Link2,
  Sparkles,
  ChevronDown,
  Send,
  CalendarDays,
  Save,
  Check,
  Info,
  X,
  Copy,
  ArrowUpLeft,
  LoaderCircle,
  FileImage,
  AlignRight,
} from "lucide-react";
import { useLocale } from "./Locale";
import { PlatformIcon } from "./PlatformIcon";
import { PostPreview } from "./PostPreview";
import { PreviewToggle } from "./PreviewToggle";
import { platforms, type PlatformId, canEdit, canPublish, validateContent } from "@/lib/social/platforms";
import type { Workspace } from "@/lib/social/workspace";
import { saveDraft, publishDraft, registerMedia, prepareMediaUpload } from "@/lib/social/workspace.functions";
import { supabase } from "@/integrations/supabase/client";
import { useWorkspaceSession } from "./PublisherAccess";

export function Composer({
  data,
  initialPost,
}: {
  data: Workspace;
  initialPost: Workspace["posts"][number] | null;
}) {
  const hydrated = useHydrated();
  const { t, locale } = useLocale();
  const session = useWorkspaceSession();
  const [text, setText] = useState(initialPost?.content ?? "");
  const [selected, setSelected] = useState<PlatformId[]>(
    platforms.filter((p) => initialPost?.platforms.includes(p.id)).map((p) => p.id),
  );
  const [preview, setPreview] = useState<PlatformId>("instagram");
  const [step, setStep] = useState(0);
  const [previewDetails, setPreviewDetails] = useState(false);
  const [mediaPage, setMediaPage] = useState(0);
  const [resultPage, setResultPage] = useState(0);
  const [accountIds, setAccountIds] = useState<string[]>(initialPost?.account_ids ?? []);
  const [variants, setVariants] = useState<Record<string, string>>({});
  const [custom, setCustom] = useState(false);
  const [media, setMedia] = useState<LocalMedia[]>([]);
  const [dialog, setDialog] = useState<"link" | "schedule" | "library" | null>(null);
  const [link, setLink] = useState("");
  const [notice, setNotice] = useState("");
  const [draftId, setDraftId] = useState<string | undefined>(initialPost?.id);
  const [uploading, setUploading] = useState(false);
  const [results, setResults] = useState<
    { platform: string; account: string; state: string; message: string }[]
  >([]);
  const fileInput = useRef<HTMLInputElement>(null);
  const urls = useRef<string[]>([]);
  const query = useQueryClient();
  const saveFn = useServerFn(saveDraft),
    publishFn = useServerFn(publishDraft),
    mediaFn = useServerFn(registerMedia);
  const uploadFn = useServerFn(prepareMediaUpload);
  const save = useMutation({ mutationFn: saveFn }),
    publish = useMutation({ mutationFn: publishFn }),
    register = useMutation({ mutationFn: mediaFn });
  useEffect(
    () => () => {
      for (const url of urls.current) URL.revokeObjectURL(url);
    },
    [],
  );
  const busy = save.isPending || publish.isPending || uploading;
  const editAllowed = canEdit(data.roles);
  const publishAllowed = canPublish(data.roles);
  const togglePlatform = (id: PlatformId) => {
    setSelected((v) => (v.includes(id) ? v.filter((p) => p !== id) : [...v, id]));
    setPreview(id);
  };
  const savePost = async () => {
    if (!session || !editAllowed) {
      setNotice(
        t(
          "سجّل الدخول بحساب من فريق أكتس لحفظ المسودات.",
          "Sign in with an ACTES team account to save drafts.",
        ),
      );
      return null;
    }
    if (!text.trim() && media.length === 0) {
      setNotice(t("أضف محتوى قبل حفظ المسودة.", "Add content before saving."));
      return null;
    }
    if (media.some((m) => !m.id)) {
      setNotice(
        t(
          "أعد رفع الملفات بعد تسجيل الدخول لحفظها.",
          "Upload your files again after signing in to save them.",
        ),
      );
      return null;
    }
    const payload = {
      content: text,
      platforms: selected,
      account_ids: accountIds,
      media_ids: media.flatMap((m) => (m.id ? [m.id] : [])),
      variants,
      ...(draftId ? { id: draftId } : {}),
    };
    const saved = await save.mutateAsync({ data: payload });
    setDraftId(saved.id);
    await query.invalidateQueries({ queryKey: ["workspace"] });
    return saved;
  };
  const addFiles = async (files: FileList | null) => {
    if (!files) return;
    setUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (
          !["image/jpeg", "image/png", "image/webp", "video/mp4", "video/quicktime"].includes(
            file.type,
          ) ||
          file.size > 250 * 1024 * 1024
        ) {
          setNotice(
            t("الملف غير مدعوم أو أكبر من 250 MB.", "Unsupported file or larger than 250 MB."),
          );
          continue;
        }
        const url = URL.createObjectURL(file);
        urls.current.push(url);
        if (session && editAllowed) {
          const { path, token } = await uploadFn({ data: { name: file.name } });
          const uploaded = await supabase.storage.from("actes-media").uploadToSignedUrl(path, token, file);
          if (uploaded.error) throw new Error(t("تعذر رفع الملف.", "File upload failed."));
          const mime =
            file.type === "image/jpeg"
              ? "image/jpeg"
              : file.type === "image/png"
                ? "image/png"
                : file.type === "image/webp"
                  ? "image/webp"
                  : file.type === "video/mp4"
                    ? "video/mp4"
                    : "video/quicktime";
          const registered = await register.mutateAsync({
            data: { path, name: file.name, mime_type: mime, size_bytes: file.size },
          });
          setMedia((v) => [...v, { url, name: file.name, type: file.type, id: registered.id }]);
        } else setMedia((v) => [...v, { url, name: file.name, type: file.type }]);
      }
      await query.invalidateQueries({ queryKey: ["workspace"] });
    } catch (error) {
      setNotice(error instanceof Error ? error.message : t("تعذر رفع الملف.", "Upload failed."));
    } finally {
      setUploading(false);
    }
  };
  return (
    <>
      <div className="page-heading" data-testid="composer" data-ready={hydrated}>
        <div className="eyebrow">
          <span />
          {t("مساحة واحدة. ثماني منصات.", "ONE WORKSPACE. EIGHT PLATFORMS.")}
        </div>
        <div className="heading-row">
          <div>
            <h1>
              {t("أنشئ منشورك القادم", "Create your next post")}
              <span className="heading-dot">.</span>
            </h1>
            <p>
              {t(
                "اكتب مرة واحدة، وشارك قصتك حيث يتواجد جمهورك.",
                "Write once. Share your story wherever your audience is.",
              )}
            </p>
          </div>
          <div className="connection-pill">
            <span className="dot" />
            <strong>{data.accounts.filter((a) => a.status === "connected").length}</strong>
            {t("حسابات متصلة", "connected accounts")}
            <Link2 size={15} />
          </div>
        </div>
      </div>
      <nav className="screen-tabs post-stepper" aria-label={t("خطوات المنشور", "Post steps")}>
        {[t("المحتوى", "Content"), t("المنصات", "Platforms"), t("المعاينة", "Preview")].map((label, index) => (
          <button key={label} className={step === index ? "active" : ""} data-progress={index < step ? "past" : "upcoming"} aria-current={step === index ? "step" : undefined} onClick={() => setStep(index)}>
            <span>{index + 1}</span>{label}
          </button>
        ))}
      </nav>
      {step === 2 && (selected.some((id) => id === "whatsapp" || id === "tiktok") || results.length > 0) && <PreviewToggle details={previewDetails} onChange={setPreviewDetails} />}
      <div className="composer-layout" data-step={step} data-preview-details={previewDetails}>
        <div className="editor-column">
          <section className="panel composer-panel">
            <div className="panel-header">
              <h2>
                <span className="section-number">01</span>
                {t("محتوى المنشور", "Post content")}
              </h2>
              <span className="status-tag">
                <i />
                {t("مسودة", "Draft")}
              </span>
            </div>
            <div className="editor-area">
              <label className="sr-only" htmlFor="post-content">
                {t("نص المنشور", "Post text")}
              </label>
              <textarea
                id="post-content"
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={t(
                  "ما الذي تود مشاركته اليوم؟\nاكتب فكرتك… ودعها تصل إلى الجميع.",
                  "What would you like to share today?\nWrite your idea… let it reach everyone.",
                )}
                maxLength={10000}
              />
              <div className="editor-meta">
                <span>
                  <AlignRight size={14} />
                  {t("نص موحد لجميع المنصات", "One text for all platforms")}
                </span>
                <span>{text.length.toLocaleString(locale)} / 10,000</span>
              </div>
            </div>
            <div className="attachment-toolbar">
              <div>
                <button
                  onClick={() => {
                    if (fileInput.current) {
                      fileInput.current.accept = "image/jpeg,image/png,image/webp";
                      fileInput.current.click();
                    }
                  }}
                >
                  <ImagePlus size={18} />
                  {t("صور", "Images")}
                </button>
                <button
                  onClick={() => {
                    if (fileInput.current) {
                      fileInput.current.accept = "video/mp4,video/quicktime";
                      fileInput.current.click();
                    }
                  }}
                >
                  <Video size={18} />
                  {t("فيديو", "Video")}
                </button>
                <button onClick={() => setDialog("link")}>
                  <Link2 size={18} />
                  {t("رابط", "Link")}
                </button>
              </div>
              <button className="library-control" onClick={() => setDialog("library")}>
                <FileImage size={15} />
                {t("من المكتبة", "From library")}
              </button>
              <input
                className="sr-only"
                ref={fileInput}
                type="file"
                aria-label={t("رفع وسائط", "Upload media")}
                multiple
                onChange={(e) => {
                  addFiles(e.target.files).catch(() =>
                    setNotice(t("تعذر رفع الملفات.", "Upload failed.")),
                  );
                  e.target.value = "";
                }}
              />
            </div>
            {media.length > 0 && (
              <div className="media-thumbnails">
                {media.slice(Math.min(mediaPage, media.length - 1), Math.min(mediaPage, media.length - 1) + 1).map((m) => (
                  <div key={m.url}>
                    {m.type.startsWith("image/") ? (
                      <img src={m.url} alt={m.name} width={72} height={72} />
                    ) : (
                      <Video size={25} />
                    )}
                    <span>{m.name}</span>
                    <button
                      aria-label={`${t("إزالة", "Remove")} ${m.name}`}
                      onClick={() => setMedia((v) => v.filter((item) => item.url !== m.url))}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {media.length > 1 && <CompactPager page={Math.min(mediaPage, media.length - 1)} count={media.length} onChange={setMediaPage} />}
            <div className="ai-strip">
              <span>
                <Sparkles size={17} />
                <strong>{t("فكرة صغيرة، منشور مؤثر", "Small idea. Great post.")}</strong>
              </span>
              <WritingAssistant text={text} setText={setText} allowed={editAllowed} />
            </div>
          </section>
          <section className="panel destinations-panel">
            <div className="panel-header">
              <h2>
                <span className="section-number">02</span>
                {t("أين تريد النشر؟", "Where would you like to publish?")}
              </h2>
              <button
                className="text-button"
                onClick={() => setSelected(selected.length === 8 ? [] : platforms.map((p) => p.id))}
              >
                {selected.length === 8
                  ? t("إلغاء الكل", "Deselect all")
                  : t("اختيار الكل", "Select all")}
              </button>
            </div>
            <p className="section-hint">
              {t(
                "اختر منصاتك، وسنتولى توضيح طريقة النشر لكل منها.",
                "Choose your platforms. We’ll show how each one publishes.",
              )}
            </p>
            <div className="platform-grid">
              {platforms.map((p) => (
                <button
                  key={p.id}
                  data-platform={p.id}
                  className={`platform-card ${selected.includes(p.id) ? "is-selected" : ""}`}
                  onClick={() => togglePlatform(p.id)}
                  aria-pressed={selected.includes(p.id)}
                >
                  <div className="platform-card-top">
                    <PlatformIcon id={p.id} size={23} />
                    <span className="selection-box">
                      {selected.includes(p.id) && <Check size={12} />}
                    </span>
                  </div>
                  <strong>{p.name}</strong>
                  <small>{t(p.note, p.enNote)}</small>
                  <span className={`platform-state ${p.mode === "manual" ? "manual" : ""}`}>
                    <i />
                    {p.mode === "manual"
                      ? t("إكمال يدوي", "Manual")
                      : data.accounts.some((a) => a.platform === p.id && a.status === "connected")
                        ? t("متصل", "Connected")
                        : t("غير متصل", "Not connected")}
                  </span>
                </button>
              ))}
            </div>
            {selected.some((id) => data.accounts.some((a) => a.platform === id)) && (
              <div className="account-choices">
                {data.accounts
                  .filter((a) =>
                    selected.includes(platforms.find((p) => p.id === a.platform)?.id ?? "facebook"),
                  )
                  .map((a) => (
                    <label key={a.id}>
                      <input
                        type="checkbox"
                        checked={accountIds.includes(a.id)}
                        onChange={() =>
                          setAccountIds((v) =>
                            v.includes(a.id) ? v.filter((id) => id !== a.id) : [...v, a.id],
                          )
                        }
                      />
                      {a.name}
                    </label>
                  ))}
              </div>
            )}
            <div className="customize-row">
              <div>
                <strong>{t("خصّص المحتوى لكل منصة", "Customize for each platform")}</strong>
                <small>{t("رسالة مختلفة، بنفس الفكرة", "Different message. Same idea.")}</small>
              </div>
              <button
                className={`switch ${custom ? "on" : ""}`}
                role="switch"
                aria-checked={custom}
                aria-label={t("تخصيص المحتوى", "Customize content")}
                onClick={() => setCustom(!custom)}
              >
                <span />
              </button>
            </div>
            {custom && (
              <div className="variants">
                <select aria-label={t("منصة التخصيص", "Customize platform")} value={preview} onChange={(e) => {
                  const found = platforms.find((p) => p.id === e.target.value);
                  if (found) setPreview(found.id);
                }}>
                  {selected.map((id) => <option key={id} value={id}>{platforms.find((p) => p.id === id)?.name}</option>)}
                </select>
                {selected.filter((id) => id === preview).map((id) => (
                  <label key={id}>
                    {platforms.find((p) => p.id === id)?.name}
                    <textarea
                      value={variants[id] ?? text}
                      onChange={(e) => setVariants((v) => ({ ...v, [id]: e.target.value }))}
                    />
                  </label>
                ))}
              </div>
            )}
          </section>
          <div className="editor-actions">
            <button
              className="button primary publish-button"
              disabled={busy || !publishAllowed || selected.length === 0}
              onClick={async () => {
                try {
                  const errors = validateContent(
                    text,
                    selected,
                    media.length,
                    media.filter((m) => m.type.startsWith("video/")).length,
                  );
                  if (errors.length) {
                    setNotice(errors.join(" "));
                    return;
                  }
                  const saved = await savePost();
                  if (!saved) return;
                  const output = await publish.mutateAsync({ data: { id: saved.id } });
                  setResults(output.results);
                  setPreviewDetails(true);
                  setStep(2);
                  setDraftId(undefined);
                  await query.invalidateQueries({ queryKey: ["workspace"] });
                } catch (error) {
                  setNotice(
                    error instanceof Error ? error.message : t("تعذر النشر.", "Publishing failed."),
                  );
                }
              }}
            >
              {busy ? <LoaderCircle size={17} className="spin" /> : <Send size={17} />}
              <span>
                {t("نشر الآن", "Publish now")}
                <small>Publish Everywhere</small>
              </span>
              <span className="publish-count">{selected.length}</span>
            </button>
            <button className="button secondary" onClick={() => setDialog("schedule")}>
              <CalendarDays size={17} />
              {t("جدولة", "Schedule")}
              <ChevronDown size={13} />
            </button>
            <button
              className="button draft-button"
              disabled={busy}
              onClick={async () => {
                try {
                  const saved = await savePost();
                  if (saved) setNotice(t("تم حفظ المسودة بأمان.", "Draft saved securely."));
                } catch (error) {
                  setNotice(error instanceof Error ? error.message : "Save failed");
                }
              }}
            >
              <Save size={17} />
              {t("حفظ مسودة", "Save draft")}
            </button>
          </div>
          {!session && <p className="action-help">
            <Info size={14} />
            {t(
                  "سجّل الدخول لحفظ محتواك والنشر بصلاحيات فريق أكتس.",
                  "Sign in to save content and publish with your team permissions.",
                )}
          </p>}
          {selected.some((p) => p === "whatsapp" || p === "tiktok") && (
            <div className="panel manual-panel">
              <strong>{t("إكمال المشاركة اليدوية", "Complete manual sharing")}</strong>
              <p>
                {t(
                  "انسخ النص، نزّل المرفقات، ثم انشر داخل المنصة. لن نعتبر فتح التطبيق نجاح نشر.",
                  "Copy text, download attachments, then publish in the platform. Opening it is not publishing.",
                )}
              </p>
              <button
                className="button secondary"
                onClick={() => {
                  navigator.clipboard
                    .writeText(text)
                    .then(() => setNotice(t("تم نسخ النص.", "Text copied.")))
                    .catch(() =>
                      setNotice(
                        t(
                          "لم يتم النسخ؛ حدّد النص وانسخه.",
                          "Copy failed; select and copy the text.",
                        ),
                      ),
                    );
                }}
              >
                <Copy size={15} />
                {t("نسخ النص", "Copy text")}
              </button>
              {media.slice(Math.min(mediaPage, media.length - 1), Math.min(mediaPage, media.length - 1) + 1).map((m) => (
                <a className="button secondary" key={m.url} href={m.url} download={m.name}>
                  {t("تنزيل", "Download")} {m.name}
                </a>
              ))}
              {media.length > 1 && <CompactPager page={Math.min(mediaPage, media.length - 1)} count={media.length} onChange={setMediaPage} />}
              {selected.includes("whatsapp") && (
                <a
                  className="button secondary"
                  href="https://web.whatsapp.com/"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("فتح واتساب", "Open WhatsApp")}
                  <ArrowUpLeft size={15} />
                </a>
              )}
              {selected.includes("tiktok") && (
                <a
                  className="button secondary"
                  href="https://www.tiktok.com/upload"
                  target="_blank"
                  rel="noreferrer"
                >
                  {t("فتح تيك توك", "Open TikTok")}
                  <ArrowUpLeft size={15} />
                </a>
              )}
            </div>
          )}
          {results.length > 0 && (
            <div className="panel results-panel">
              <h3>{t("نتائج الوجهات", "Destination results")}</h3>
              {results.slice(resultPage, resultPage + 1).map((r, i) => (
                <div key={`${r.platform}-${i}`}>
                  <strong>{r.account}</strong>
                  <span>{r.message}</span>
                  <small>{r.state}</small>
                </div>
              ))}
              {results.length > 1 && <CompactPager page={resultPage} count={results.length} onChange={setResultPage} />}
            </div>
          )}
        </div>
        <PostPreview
          text={variants[preview] ?? text}
          selected={selected}
          preview={preview}
          onPreview={setPreview}
          files={media}
        />
      </div>
      {notice && (
        <div role="status" className="toast">
          <Info size={18} />
          <span>{notice}</span>
          <button
            className="icon-button"
            aria-label={t("إغلاق التنبيه", "Close notification")}
            onClick={() => setNotice("")}
          >
            <X size={16} />
          </button>
        </div>
      )}
      <ComposerDialogs
        dialog={dialog}
        setDialog={setDialog}
        link={link}
        setLink={setLink}
        setText={setText}
        setNotice={setNotice}
        setMedia={setMedia}
        data={data}
      />
    </>
  );
}
