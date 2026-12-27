import { useLocale } from "./Locale";

export function PreviewToggle({ details, onChange }: { details: boolean; onChange: (value: boolean) => void }) {
  const { t } = useLocale();
  return (
    <nav className="preview-toggle" aria-label={t("عرض المعاينة", "Preview view")}>
      <button aria-pressed={!details} onClick={() => onChange(false)}>{t("شكل المنشور", "Post appearance")}</button>
      <button aria-pressed={details} onClick={() => onChange(true)}>{t("المشاركة والنتائج", "Sharing and results")}</button>
    </nav>
  );
}