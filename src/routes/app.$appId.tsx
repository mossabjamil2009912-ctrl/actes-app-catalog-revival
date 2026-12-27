import { createFileRoute, Link, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { ArrowUp, RotateCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getAppById, getFreshAppUrl } from "@/lib/launcher-apps";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/app/$appId")({
  beforeLoad: ({ params }) => {
    if (getAppById(params.appId)?.url === "/office") throw redirect({ to: "/office", replace: true });
    if (getAppById(params.appId)?.url === "/catalogs") throw redirect({ to: "/catalogs", replace: true });
    if (getAppById(params.appId)?.url === "/desk") throw redirect({ to: "/desk", replace: true });
    if (getAppById(params.appId)?.url === "/engineers") throw redirect({ to: "/engineers", replace: true });
    if (getAppById(params.appId)?.url === "/social") throw redirect({ to: "/social", replace: true });
    if (getAppById(params.appId)?.url === "/cloud") throw redirect({ to: "/cloud", replace: true });
  },
  head: ({ params }) => {
    const app = getAppById(params.appId);
    const title = `${app?.name ?? "التطبيق غير موجود"} | تطبيقات أكتس`;
    const description = `تطبيقات أكتس — ${app?.name ?? "العودة إلى قائمة التطبيقات"}.`;
    return { meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ] };
  },
  component: AppViewer,
});

const FRAME_ALLOW = "clipboard-read; clipboard-write; geolocation; fullscreen; storage-access; web-share; microphone; camera";
const floatingButton = "fixed bottom-1 z-50 flex size-5 items-center justify-center bg-transparent text-foreground opacity-70 transition active:scale-90 hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring";

function AppViewer() {
  const { appId } = Route.useParams();
  const app = getAppById(appId);
  // Set on the client only, so server and browser render the same markup.
  const [refreshKey, setRefreshKey] = useState<number | null>(null);
  useEffect(() => { setRefreshKey(Date.now()); }, [appId]);
  usePhoneBackGuard(appId);
  const src = app && refreshKey !== null ? getFreshAppUrl(app.url, refreshKey) : null;

  return (
    <main dir="rtl" className="relative h-dvh w-full overflow-hidden bg-background text-foreground">
      <h1 className="sr-only">{app?.name ?? "التطبيق غير موجود"}</h1>
      {app ? (src && refreshKey !== null && ("portrait" in app && app.portrait
        ? <PortraitFrame key={refreshKey} appId={appId} url={src} title={app.name} />
        : <iframe key={refreshKey} src={src} title={app.name} className="block h-full w-full border-0" allow={FRAME_ALLOW} allowFullScreen />))
        : <div className="flex h-full items-center justify-center"><p>التطبيق غير موجود</p></div>}
      <Button asChild variant="ghost" size="icon" className="fixed top-[calc(max(0.5rem,env(safe-area-inset-top))+2cm)] right-[max(0.5rem,env(safe-area-inset-right))] z-50 size-5.5 bg-transparent p-0 text-viewer-exit mix-blend-difference hover:bg-transparent hover:text-viewer-exit [&_svg]:size-3">
        <Link to="/" replace aria-label="رجوع إلى تطبيقات أكتس" title="الخروج إلى قائمة التطبيقات">
          <ArrowUp strokeWidth={3} aria-hidden="true" />
        </Link>
      </Button>
      {app && (
        <button type="button" aria-label="تحديث التطبيق" title="تحديث" className={`left-1 ${floatingButton}`} onClick={() => setRefreshKey(Date.now())}>
          <RotateCw className="size-2" strokeWidth={3} aria-hidden="true" />
        </button>
      )}
    </main>
  );
}

type GuardState = { actesGuard?: string } | null;

// Phone back steps through the opened app's own pages first (the frame's history
// is part of the page history); once those run out it lands on the entry under
// this guard and returns to the launcher instead of leaving the program.
function usePhoneBackGuard(appId: string) {
  const router = useRouter();
  const navigate = useNavigate();
  useEffect(() => {
    const base = window.location.pathname;
    if ((window.history.state as GuardState)?.actesGuard !== appId) {
      router.history.push(base + window.location.search, { actesGuard: appId });
    }
    const onPop = () => {
      if (window.location.pathname !== base) return;
      if ((window.history.state as GuardState)?.actesGuard === appId) return;
      void navigate({ to: "/", replace: true });
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, [appId, router, navigate]);
}

function PortraitFrame({ appId, url, title }: { appId: string; url: string; title: string }) {
  const boxRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const key = `actes-window-size-${appId}`;
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as { w?: number; h?: number } | null;
      if (saved?.w && saved.h) { box.style.width = `${saved.w}px`; box.style.height = `${saved.h}px`; }
    } catch { /* ignore bad saved size */ }
    let ready = false;
    const observer = new ResizeObserver(() => {
      if (!ready) { ready = true; return; }
      localStorage.setItem(key, JSON.stringify({ w: Math.round(box.offsetWidth), h: Math.round(box.offsetHeight) }));
    });
    observer.observe(box);
    return () => observer.disconnect();
  }, [appId]);

  return (
    <div className="flex h-full w-full items-center justify-center overflow-auto bg-muted">
      <div ref={boxRef} data-testid="portrait-window" className="flex max-h-full max-w-full flex-col overflow-hidden bg-card shadow-lg" style={{ width: 430, height: "100%", minWidth: 280, minHeight: 360, resize: "both" }}>
        <iframe src={url} title={title} className="min-h-0 w-full flex-1 border-0 bg-background" allow={FRAME_ALLOW} allowFullScreen />
        <div className="h-3 shrink-0 border-t bg-card" aria-hidden="true" />
      </div>
    </div>
  );
}
