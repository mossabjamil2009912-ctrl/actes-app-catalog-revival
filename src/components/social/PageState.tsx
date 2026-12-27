import { useRouter } from "@tanstack/react-router";
export function PageError() {
  const router = useRouter();
  return (
    <div className="empty-state">
      <h2>تعذر تحميل الصفحة</h2>
      <p>تحقق من تسجيل الدخول وصلاحياتك.</p>
      <button
        className="button secondary"
        onClick={() => {
          router.invalidate().catch(() => {});
        }}
      >
        إعادة المحاولة
      </button>
    </div>
  );
}
export function PageNotFound() {
  return (
    <div className="empty-state">
      <h2>الصفحة غير موجودة</h2>
    </div>
  );
}
