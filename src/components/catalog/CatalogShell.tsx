import { type ReactNode } from "react";
import { RotateCw } from "lucide-react";
import { AppBackArrow } from "@/components/AppBackArrow";
import { AssistantWidget } from "./AssistantWidget";
import { ShareSheet } from "./ShareSheet";
import "./catalog.css";
export function CatalogShell({ children, assistant = true }: { children: ReactNode; assistant?: boolean }) {
 return <div dir="rtl" className="catalog-theme min-h-dvh bg-background text-foreground">
   {children}
   <AppBackArrow/>
   <button type="button" aria-label="تحديث التطبيق" title="تحديث" onClick={() => window.location.reload()} className="fixed bottom-1 left-1 z-[80] flex size-5 items-center justify-center bg-transparent text-foreground opacity-70"><RotateCw className="size-2" strokeWidth={3}/></button>
   {assistant && <AssistantWidget/>}<ShareSheet/>
 </div>;
}
