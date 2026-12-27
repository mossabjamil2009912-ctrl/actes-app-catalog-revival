import { apps } from "@/lib/launcher-apps";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { useRouterState } from "@tanstack/react-router";
import { CatalogShell } from "@/components/catalog/CatalogShell";
import { DeskShell } from "@/components/desk/DeskShell";
import { DatabaseNotice } from "@/components/DatabaseNotice";
import { withoutDatabase } from "@/lib/preview-mode";
import { isDeskPath } from "@/lib/desk/paths";
import { Toaster } from "@/components/ui/sonner";

import appCss from "../styles.css?url";
import appIcon192 from "../assets/actes-app-icon-192.png.asset.json";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { registerAppServiceWorker } from "../lib/pwa";
import { markPhoneApp } from "../lib/phone-app";
import { AuthSessionProvider } from "@lovable.dev/lovable-auth-js";
import { loadSession } from "@/integrations/auth/session";
import { lovable } from "@/integrations/lovable-client";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you're looking for doesn't exist or has been moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  // Pages can carry the signed-in account, so no shared cache may keep them.
  headers: () => ({ "Cache-Control": "private, no-store" }),
  beforeLoad: async () => ({ session: await loadSession() }),
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#ffffff" },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "تطبيقات أكتس" },
      { title: "تطبيقات أكتس | ACTES Apps" },
      { name: "description", content: "بوابة واحدة لجميع تطبيقات أكتس" },
      { name: "author", content: "Lovable" },
      { property: "og:title", content: "تطبيقات أكتس | ACTES Apps" },
      { property: "og:description", content: "بوابة واحدة لجميع تطبيقات أكتس" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:site", content: "@Lovable" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.png", type: "image/png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "apple-touch-icon", href: appIcon192.url },
      // Warm up connections to every launcher app so opening one starts faster.
      ...apps.filter((app) => !app.url.startsWith("/")).map((app) => ({ rel: "preconnect", href: new URL(app.url).origin })),
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  // Customer Desk tokens hang off <html> so dialogs rendered outside the page keep its theme.
  const desk = useRouterState({ select: (state) => isDeskPath(state.location.pathname) });
  // Social media styles are scoped to this class so they never restyle the other apps.
  const social = useRouterState({ select: (state) => state.location.pathname === "/social" || state.location.pathname.startsWith("/social/") });
  return (
    <html lang="en" className={desk ? "desk-theme" : social ? "social-theme" : undefined}>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient, session } = Route.useRouteContext();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const catalogPage = pathname === "/catalogs" || pathname.startsWith("/catalog/") || pathname === "/catalog-admin" || pathname === "/catalog-assistant";

  useEffect(() => {
    // Single registrar; refuses to run in dev, in iframes and on preview hosts.
    void registerAppServiceWorker();
    markPhoneApp();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {withoutDatabase() && !pathname.startsWith("/app/") && <DatabaseNotice />}
      <AuthSessionProvider client={lovable.auth} session={session}>
        {isDeskPath(pathname) ? <DeskShell><Outlet /></DeskShell> : catalogPage ? <CatalogShell assistant={pathname !== "/catalog-assistant" && pathname !== "/catalog-admin"}><Outlet /></CatalogShell> : <Outlet />}
      </AuthSessionProvider>
      <Toaster position="top-center" />
    </QueryClientProvider>
  );
}
