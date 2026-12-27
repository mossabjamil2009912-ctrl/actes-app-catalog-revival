import { useLocale } from "./Locale";

export function CompactPager({ page, count, onChange }: {
  page: number;
  count: number;
  onChange: (page: number) => void;
}) {
  const { t } = useLocale();
  const pages = Math.max(1, count);
  return (
    <nav className="compact-pager" aria-label={t("صفحات المحتوى", "Content pages")}>
      <button className="button secondary" disabled={page <= 0} onClick={() => onChange(page - 1)}>
        {t("السابق", "Previous")}
      </button>
      <span>{page + 1} / {pages}</span>
      <button className="button secondary" disabled={page >= pages - 1} onClick={() => onChange(page + 1)}>
        {t("التالي", "Next")}
      </button>
    </nav>
  );
}