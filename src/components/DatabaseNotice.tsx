/** Shown on every page until the database is connected. */
export function DatabaseNotice() {
  return (
    <p role="note" dir="rtl" className="bg-secondary px-3 py-2 text-center text-xs leading-5 text-secondary-foreground">
      نسخة أولية: قاعدة البيانات وتسجيل الدخول غير مربوطين بعد. تعمل الآن أدوات المكتب وتصفّح الكتالوجات.
    </p>
  );
}
