import { Link } from "@tanstack/react-router";
import { ArrowUp, RotateCw, FileUp } from "lucide-react";
import logoAsset from "@/assets/office/actes-logo-v2.png.asset.json";
import { ResultSheet } from "./ResultSheet";
import "./office.css";
import { ServiceLinkSettings } from "./ServiceLinkSettings";
import { useRef, useState, type ReactNode } from "react";

export function Shell({ children }: { children: ReactNode }) {
  return (
    <div dir="rtl" className="office-theme min-h-dvh bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Link to="/office" className="flex items-center gap-2">
            <img src={logoAsset.url} width={507} height={221} fetchPriority="high" alt="أكتس" className="h-10 w-auto" />
          </Link>
          <ServiceLinkSettings />
        </div>
      </header>
      <main>{children}</main>
      <ResultSheet />
      <Link to="/" replace aria-label="رجوع إلى تطبيقات أكتس" title="الخروج إلى قائمة التطبيقات" className="desk-app-back app-exit fixed top-[calc(max(0.5rem,env(safe-area-inset-top))+2cm)] right-[max(0.5rem,env(safe-area-inset-right))] z-[80] flex size-5.5 items-center justify-center text-viewer-exit mix-blend-difference"><ArrowUp className="size-3" strokeWidth={3}/></Link>
      <button type="button" aria-label="تحديث التطبيق" title="تحديث" onClick={() => window.location.reload()} className="fixed bottom-1 left-1 z-[80] flex size-5 items-center justify-center bg-transparent text-foreground opacity-70"><RotateCw className="size-2" strokeWidth={3}/></button>
    </div>
  );
}

export function PageTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <div className="mx-auto max-w-6xl px-4 pt-8 pb-4">
      <h1 className="text-3xl text-primary md:text-4xl">{title}</h1>
      <p className="mt-1 text-muted-foreground">{sub}</p>
    </div>
  );
}

export function FileDrop({
  onFiles,
  multiple,
  label = "اختر ملف PDF",
  accept = "application/pdf,.pdf",
  exts = [".pdf"],
  localProcessing = true,
}: {
  localProcessing?: boolean;
  accept?: string;
  exts?: string[];
  onFiles: (files: File[]) => void;
  multiple?: boolean;
  label?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const take = (list: FileList | null) => {
    const files = Array.from(list ?? []).filter(
      (f) => exts.some((x) => f.name.toLowerCase().endsWith(x)),
    );
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };
  return (
    <div className="mx-auto max-w-6xl px-4">
      <button
        type="button"
        onClick={() => ref.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          take(e.dataTransfer.files);
        }}
        className={`flex w-full flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed px-6 py-16 transition-colors ${
          over ? "border-accent bg-accent/10" : "border-border bg-card hover:border-primary/50"
        }`}
      >
        <span className="grid h-14 w-14 place-items-center rounded-full bg-accent text-accent-foreground">
          <FileUp className="h-7 w-7" />
        </span>
        <span className="text-lg font-semibold">{label}</span>
        <span className="text-sm text-muted-foreground">أو اسحب الملف وأفلته هنا{localProcessing ? " — لا يغادر جهازك" : " — يُرسل النص للترجمة الذكية"}</span>
      </button>
      <input
        ref={ref}
        type="file"
        accept={accept}
        multiple={multiple}
        hidden
        onChange={(e) => {
          take(e.target.files);
          e.target.value = "";
        }}
      />
    </div>
  );
}

export function Busy({ text = "جارٍ التحميل…" }: { text?: string }) {
  return (
    <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-10 text-muted-foreground">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-accent border-t-transparent" />
      {text}
    </div>
  );
}
