import { type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { ArrowUp, RotateCw } from "lucide-react";
import { CloudLanguageProvider } from "@/components/desk/CloudLanguage";
import { AssistantBubble } from "@/components/desk/AssistantBubble";
import { AppFullscreen } from "@/components/desk/AppFullscreen";
import { CustomerQuestionVoiceProvider } from "@/components/desk/CustomerQuestionVoice";
import { isCloudPath, isCloudQuery } from "@/lib/desk/actes-cloud";
import { isEmbeddedOrBypassed } from "@/lib/desk/pwa";
import { isDeskStaffPath } from "@/lib/desk/paths";
import watermarkLogoAsset from "@/assets/desk/actes-logo-clean.png.local.json";

const persister = createAsyncStoragePersister({
  storage: {
    getItem: (k) => (isEmbeddedOrBypassed() ? Promise.resolve(null) : idbGet(k)),
    setItem: (k, v) => (isEmbeddedOrBypassed() ? Promise.resolve() : idbSet(k, v)),
    removeItem: (k) => idbDel(k),
  },
  key: "actes-crm-cache",
  throttleTime: 2000,
});

/** Providers and chrome the Customer Desk pages expect; the launcher owns offline registration. */
export function DeskShell({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const cloud = isCloudPath(pathname);
  const portal = pathname.startsWith("/station/") || cloud;
  const noc = pathname === "/noc";
  const staff = isDeskStaffPath(pathname);
  return (
    <CustomerQuestionVoiceProvider><PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister,
        maxAge: 30 * 24 * 60 * 60_000,
        buster: __APP_VERSION__,
        dehydrateOptions: {
          shouldDehydrateQuery: (query) =>
            query.state.status === "success" &&
            !query.meta?.["private"] &&
            !isCloudQuery(query.queryKey) &&
            !query.queryKey.some(
              (key) => typeof key === "string" && (key.startsWith("portal:") || key === "station-portal"),
            ),
        },
      }}
    >
      {cloud ? <CloudLanguageProvider>{children}</CloudLanguageProvider> : children}
      <div className={cloud ? "app-watermark cloud-watermark" : "app-watermark"} aria-hidden="true">
        <img src={watermarkLogoAsset.url} alt="" draggable={false} />
      </div>
      <AppFullscreen />
      {!portal && !noc && <AssistantBubble />}
      {(staff || cloud) && (
        <>
          <Link to="/" replace aria-label="رجوع إلى تطبيقات أكتس" title="الخروج إلى قائمة التطبيقات" className="desk-app-back app-exit fixed top-[calc(max(0.5rem,env(safe-area-inset-top))+2cm)] right-[max(0.5rem,env(safe-area-inset-right))] z-[80] flex size-5.5 items-center justify-center text-viewer-exit mix-blend-difference"><ArrowUp className="size-3" strokeWidth={3} /></Link>
          <button type="button" aria-label="تحديث التطبيق" title="تحديث" onClick={() => window.location.reload()} className="fixed bottom-1 left-1 z-[80] flex size-5 items-center justify-center bg-transparent text-foreground opacity-70"><RotateCw className="size-2" strokeWidth={3} /></button>
        </>
      )}
    </PersistQueryClientProvider></CustomerQuestionVoiceProvider>
  );
}
