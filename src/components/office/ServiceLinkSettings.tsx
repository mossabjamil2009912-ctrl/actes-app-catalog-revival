import { useEffect, useState } from "react";
import { Settings, Copy, X } from "lucide-react";
import { toast } from "sonner";
import { getOfficeUrl } from "@/lib/office/site-url";
export function ServiceLinkSettings() {
 const [open,setOpen]=useState(false); const [url,setUrl]=useState("");
 useEffect(()=>{setUrl(getOfficeUrl(window.location.origin));},[]);
 return <><button type="button" aria-label="الإعدادات" onClick={()=>setOpen(true)} className="grid size-9 place-items-center rounded-full border bg-card text-muted-foreground"><Settings className="size-5"/></button>
 {open && <div role="dialog" aria-modal="true" aria-label="رابط أدوات مكتب أكتس" className="fixed inset-0 z-50 grid place-items-center bg-foreground/40 p-4"><div className="w-full max-w-md rounded-2xl border bg-card p-5"><div className="mb-3 flex items-center justify-between"><h2 className="font-bold">رابط أدوات مكتب أكتس</h2><button type="button" aria-label="إغلاق" onClick={()=>setOpen(false)}><X className="size-5"/></button></div><p className="mb-3 text-sm text-muted-foreground">يتبع الرابط نطاق هذا المشروع تلقائيًا عند تغييره.</p><input aria-label="رابط التطبيق" dir="ltr" readOnly value={url} className="w-full rounded-xl border bg-background p-2 text-sm"/><button type="button" onClick={async()=>{try{await navigator.clipboard.writeText(url);toast.success("تم نسخ الرابط");}catch{toast.error("تعذّر النسخ");}}} className="mt-3 flex items-center gap-2 rounded-xl border px-3 py-2"><Copy className="size-4"/>نسخ الرابط</button></div></div>}</>;
}
