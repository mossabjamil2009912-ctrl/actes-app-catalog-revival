import { useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { Settings, X } from "lucide-react";
export function PublishUrlSettings({ extra }: { extra?: ReactNode }) {
  const [open, setOpen] = useState(false);
  return <>
    <button onClick={() => setOpen(true)} aria-label="الإعدادات" className="absolute left-0 top-0 rounded-full p-2 text-muted-foreground hover:text-primary"><Settings className="h-5 w-5" /></button>
    {open && <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/80 p-4" onClick={() => setOpen(false)}>
      <section role="dialog" aria-label="إعدادات الكتالوجات" dir="rtl" className="w-full max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 text-right" onClick={e => e.stopPropagation()}>
        <div className="flex justify-between"><h2 className="text-lg font-bold">الإعدادات</h2><button onClick={() => setOpen(false)} aria-label="إغلاق"><X className="h-5 w-5" /></button></div>
        <p className="text-sm text-muted-foreground">روابط الكتالوجات تتبع نطاق هذا المشروع تلقائيًا.</p>
        {extra}
        <Link to="/catalog-admin" className="block rounded-xl bg-primary px-4 py-3 text-center font-semibold text-primary-foreground">إدارة الكتالوجات</Link>
      </section>
    </div>}
  </>;
}
