import { type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUp, RotateCw } from "lucide-react";
import { AssistantWidget } from "./AssistantWidget";
import { ShareSheet } from "./ShareSheet";
import "./catalog.css";
export function CatalogShell({ children, assistant = true }: { children: ReactNode; assistant?: boolean }) {
 return <div dir="rtl" className="catalog-theme min-h-dvh bg-background text-foreground">
   {children}
   <Link to="/" replace aria-label="رجوع إلى تطبيقات أكتس" title="الخروج إلى قائمة التطبيقات" className="desk-app-back app-exit fixed top-[calc(max(0.5rem,env(safe-area-inset-top))+2cm)] right-[max(0.5rem,env(safe-area-inset-right))] z-[80] flex size-5.5 items-center justify-center text-viewer-exit mix-blend-difference"><ArrowUp className="size-3" strokeWidth={3}/></Link>
   <button type="button" aria-label="تحديث التطبيق" title="تحديث" onClick={() => window.location.reload()} className="fixed bottom-1 left-1 z-[80] flex size-5 items-center justify-center bg-transparent text-foreground opacity-70"><RotateCw className="size-2" strokeWidth={3}/></button>
   {assistant && <AssistantWidget/>}<ShareSheet/>
 </div>;
}
