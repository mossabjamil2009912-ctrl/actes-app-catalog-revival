import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { apps, getAppLaunchTarget } from "@/lib/launcher-apps";
import logoAsset from "@/assets/actes-logo.png.asset.json";
import { AppGate } from "@/components/AppGate";
import { getAppGate } from "@/lib/app-gate.functions";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "تطبيقات أكتس | ACTES Apps" },
      { name: "description", content: "بوابة واحدة لجميع تطبيقات أكتس للطاقة الشمسية." },
      { property: "og:title", content: "تطبيقات أكتس | ACTES Apps" },
      { property: "og:description", content: "بوابة واحدة لجميع تطبيقات أكتس للطاقة الشمسية." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  // The app list opens only after the entry code; the check never throws.
  loader: () => getAppGate().catch(() => ({ unlocked: false })),
  errorComponent: () => <AppGate><Launcher /></AppGate>,
  notFoundComponent: () => <AppGate><Launcher /></AppGate>,
  component: Index,
});

function Index() {
  const gate = Route.useLoaderData();
  return (
    <AppGate initial={gate.unlocked}>
      <Launcher />
    </AppGate>
  );
}

function Launcher() {
  return (
    <main dir="rtl" className="relative isolate min-h-screen bg-background px-3 py-3 lg:px-8 lg:py-10">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 flex items-end justify-center overflow-hidden pb-4 select-none lg:items-center lg:pb-0">
        <img src={logoAsset.url} alt="" width={507} height={221} className="h-auto w-[85%] max-w-3xl opacity-[0.07]" fetchPriority="high" draggable={false} />
      </div>
      <div className="relative mx-auto max-w-xl lg:max-w-5xl">
        <header className="mb-3 text-center lg:mb-2">
          <img src={logoAsset.url} alt="أكتس لأنظمة الطاقة وحلولها — ACTES" width={507} height={221} className="mx-auto mb-1 h-auto w-28 max-w-full lg:w-60" fetchPriority="high" />
        </header>
        <ul aria-label="تطبيقات أكتس" className="grid grid-cols-1 gap-2 pt-[2cm] lg:grid-cols-5 lg:gap-4">
          {apps.map((a) => (
            <li key={a.url}>
              <article className="launcher-app flex h-full flex-col text-center">
                <div className="flex flex-1 items-center gap-3 p-2 lg:flex-col lg:gap-0 lg:p-4">
                  <Button asChild variant="ghost" className="group h-auto w-16 shrink-0 whitespace-normal p-0 hover:bg-transparent lg:w-full">
                    <AppLaunchLink app={a} label={a.name}>
                      <span className="launcher-icon block aspect-square w-full bg-card lg:max-w-32">
                        <img src={a.iconImg} alt={`أيقونة ${a.name}`} width={512} height={512} loading="lazy" className="h-full w-full object-cover" />
                      </span>
                    </AppLaunchLink>
                  </Button>
                  <div className="min-w-0 flex-1 text-right lg:w-full lg:flex-none lg:text-center">
                    <h2 className="text-sm leading-5 font-bold text-foreground lg:mt-3 lg:min-h-10 lg:text-base lg:leading-6">{a.name}</h2>
                  </div>
                  <Button asChild variant="launch" size="sm" className="h-9 shrink-0 gap-1 px-2.5 text-xs [&_svg]:size-3.5 lg:mt-auto lg:h-8 lg:px-3">
                    <AppLaunchLink app={a} label={`فتح التطبيق: ${a.name}`}><span className="lg:hidden">فتح</span><span className="hidden lg:inline">فتح التطبيق</span> <ArrowUpRight aria-hidden="true" /></AppLaunchLink>
                  </Button>
                </div>
              </article>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}

function AppLaunchLink({ app, label, children, ...props }: { app: (typeof apps)[number]; label: string; children: ReactNode }) {
  const destination = getAppLaunchTarget(app);
  if (destination.external) {
    return <a {...props} href={destination.href} target={destination.target} rel={destination.rel} aria-label={label}>{children}</a>;
  }
  if (app.url === "/office") {
    return <Link {...props} to="/office" aria-label={label}>{children}</Link>;
  }
  if (app.url === "/catalogs") {
    return <Link {...props} to="/catalogs" aria-label={label}>{children}</Link>;
  }
  if (app.url === "/desk") {
    return <Link {...props} to="/desk" aria-label={label}>{children}</Link>;
  }
  if (app.url === "/engineers") {
    return <Link {...props} to="/engineers" aria-label={label}>{children}</Link>;
  }
  if (app.url === "/cloud") {
    return <Link {...props} to="/cloud" aria-label={label}>{children}</Link>;
  }
  return <Link {...props} to="/app/$appId" params={{ appId: destination.appId }} aria-label={label}>{children}</Link>;
}
