import { useState, type Dispatch, type SetStateAction } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, X, Check, LoaderCircle } from "lucide-react";
import { improvePost } from "@/lib/social/writing.functions";
import { useLocale } from "./Locale";
export function WritingAssistant({
  text,
  setText,
  allowed,
}: {
  text: string;
  setText: Dispatch<SetStateAction<string>>;
  allowed: boolean;
}) {
  const { t, locale } = useLocale();
  const [open, setOpen] = useState(false);
  const [task, setTask] = useState<"improve" | "hashtags" | "rewrite">("improve");
  const [suggestion, setSuggestion] = useState("");
  const [error, setError] = useState("");
  const generate = useMutation({ mutationFn: useServerFn(improvePost) });
  return (
    <>
      <button disabled={!allowed} onClick={() => setOpen(true)}>
        {t("مساعد الكتابة", "Writing assistant")}
        <Sparkles size={15} />
      </button>
      {open && (
        <div className="modal-backdrop">
          <section
            role="dialog"
            aria-modal="true"
            aria-label={t("مساعد الكتابة", "Writing assistant")}
            className="modal"
          >
            <button
              className="icon-button modal-close"
              aria-label={t("إغلاق", "Close")}
              onClick={() => setOpen(false)}
            >
              <X size={18} />
            </button>
            <h2>
              <Sparkles size={20} />
              {t("مساعد الكتابة", "Writing assistant")}
            </h2>
            <p>
              {t(
                "اقتراح اختياري باستخدام Lovable AI، تُحسب تكلفته حسب الاستخدام. راجع النص قبل اعتماده؛ لا ينشر المساعد شيئًا.",
                "Optional Lovable AI suggestions are billed by usage. Review before applying. Nothing is published.",
              )}
            </p>
            <label>
              {t("نوع المساعدة", "Task")}
              <select
                value={task}
                onChange={(e) => {
                  const value = e.target.value;
                  if (value === "improve" || value === "hashtags" || value === "rewrite")
                    setTask(value);
                }}
              >
                <option value="improve">{t("تحسين الصياغة", "Improve wording")}</option>
                <option value="rewrite">{t("صياغة تسويقية جديدة", "Marketing rewrite")}</option>
                <option value="hashtags">{t("اقتراح هاشتاقات", "Suggest hashtags")}</option>
              </select>
            </label>
            <button
              className="button primary"
              disabled={!text.trim() || generate.isPending}
              onClick={async () => {
                setError("");
                try {
                  const result = await generate.mutateAsync({ data: { text, locale, task } });
                  setSuggestion(result.text);
                } catch (error) {
                  setError(error instanceof Error ? error.message : "Request failed");
                }
              }}
            >
              {generate.isPending ? (
                <LoaderCircle className="spin" size={16} />
              ) : (
                <Sparkles size={16} />
              )}{" "}
              {t("إنشاء اقتراح", "Generate suggestion")}
            </button>
            {error && <p role="alert">{error}</p>}
            {suggestion && (
              <>
                <textarea
                  className="ai-suggestion"
                  aria-label={t("النص المقترح", "Suggested text")}
                  value={suggestion}
                  onChange={(e) => setSuggestion(e.target.value)}
                />
                <button
                  className="button secondary"
                  onClick={() => {
                    setText(task === "hashtags" ? `${text}\n${suggestion}` : suggestion);
                    setOpen(false);
                  }}
                >
                  <Check size={15} />
                  {t("اعتماد الاقتراح", "Use suggestion")}
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
