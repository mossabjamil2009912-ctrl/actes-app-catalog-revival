import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { logoutPublisher } from "@/lib/social/publisher.functions";
import { usePublisherAccess } from "./PublisherAccess";
import { PublisherLogin } from "./PublisherLogin";
import { useState, type ReactNode } from "react";
import { Link, useRouter, useHydrated } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  PenLine,
  Link2,
  CalendarDays,
  History,
  Images,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  ArrowUpLeft,
  ArrowUp,
  Menu,
  LogOut,
  UserRound,
  Globe,
  ShieldCheck,
} from "lucide-react";
import logo from "@/assets/social/actes-logo.png.asset.json";
import { useLocale } from "./Locale";
const nav = [
  { to: "/social", ar: "إنشاء منشور", en: "Create post", icon: PenLine },
  { to: "/social/accounts", ar: "الحسابات المرتبطة", en: "Social accounts", icon: Link2 },
  { to: "/social/scheduled", ar: "المنشورات المجدولة", en: "Scheduled posts", icon: CalendarDays },
  { to: "/social/history", ar: "سجل المنشورات", en: "Posts history", icon: History },
  { to: "/social/media", ar: "مكتبة الوسائط", en: "Media library", icon: Images },
  { to: "/social/analytics", ar: "الإحصائيات", en: "Analytics", icon: ChartNoAxesCombined },
  { to: "/social/settings", ar: "الإعدادات", en: "Settings", icon: Settings },
] as const;
export function AppShell({ children, active = "/social" }: { children: ReactNode; active?: string }) {
  const hydrated = useHydrated();
  const { t, locale, toggle } = useLocale();
  const router = useRouter();
  const query = useQueryClient();
  const unlocked = usePublisherAccess();
  const [loginOpen, setLoginOpen] = useState(false);
  const [loginDestination, setLoginDestination] = useState<(typeof nav)[number]["to"] | null>(null);
  const logout = useMutation({ mutationFn: useServerFn(logoutPublisher) });
  const [menu, setMenu] = useState(false);
  const [error, setError] = useState("");
  return (
    <div className="app-frame">
      <aside className={`sidebar ${menu ? "mobile-open" : ""}`}>
        <Link to="/social" className="brand">
          <img src={logo.url} alt="ACTES" width={260} height={114} fetchPriority="high" />
          <span>
            Social Media <i />
          </span>
        </Link>
        <div className="workspace-tag">
          <span className="workspace-avatar">A</span>
          <div>
            <strong>{t("مساحة عمل أكتس", "ACTES workspace")}</strong>
            <small>{t("أنظمة الطاقة وحلولها", "Energy systems & solutions")}</small>
          </div>
          <ChevronDown size={15} />
        </div>
        <div className="nav-caption">{t("مساحة العمل", "WORKSPACE")}</div>
        <nav aria-label={t("القائمة الرئيسية", "Main navigation")}>
          {nav.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              preload={unlocked ? "intent" : false}
              onClick={(event) => {
                setMenu(false);
                if (item.to !== "/social" && !unlocked) {
                  event.preventDefault();
                  setLoginDestination(item.to);
                  setLoginOpen(true);
                }
              }}
              className={`nav-item ${active === item.to ? "selected" : ""}`}
            >
              <item.icon size={19} />
              <span>{t(item.ar, item.en)}</span>
              {active === item.to && <i />}
            </Link>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="team-note">
            <ShieldCheck size={20} />
            <strong>{t("مساحة آمنة لفريقك", "A secure team workspace")}</strong>
            <p>
              {t(
                "حساباتك ومحتواك في مكان واحد، بصلاحيات واضحة.",
                "Your accounts and content, together with clear permissions.",
              )}
            </p>
          </div>
          <div className="sidebar-credit">
            <span>ACTES Social Media</span>
            <small>© ACTES · 2026</small>
          </div>
        </div>
      </aside>
      <PublisherLogin open={loginOpen} onOpenChange={(open) => {
        setLoginOpen(open);
        if (!open) setLoginDestination(null);
      }} onSignedIn={async () => {
        if (loginDestination) await router.navigate({ to: loginDestination });
      }} />
      <Link to="/" replace aria-label="رجوع إلى تطبيقات أكتس" title="الخروج إلى قائمة التطبيقات" className="desk-app-back app-exit fixed top-[calc(max(0.5rem,env(safe-area-inset-top))+2cm)] right-[max(0.5rem,env(safe-area-inset-right))] z-[80] flex size-5.5 items-center justify-center text-viewer-exit mix-blend-difference"><ArrowUp className="size-3" strokeWidth={3} /></Link>
      <div className="app-body">
        <header className="topbar" data-testid="app-header" data-ready={hydrated}>
          <div className="topbar-title">
            <button
              className="icon-button mobile-menu"
              aria-label={t("فتح القائمة", "Open menu")}
              onClick={() => setMenu(!menu)}
            >
              <Menu size={20} />
            </button>
            <Link to="/social" className="topbar-brand" aria-label={t("الرئيسية — أكتس", "Home — ACTES")}>
              <img src={logo.url} alt={t("شعار أكتس", "ACTES logo")} width={252} height={109} fetchPriority="high" />
            </Link>
            <span>{t("مساحة العمل", "Workspace")}</span>
            <span className="divider">/</span>
            <strong>
              {t(
                nav.find((n) => n.to === active)?.ar ?? "إنشاء منشور",
                nav.find((n) => n.to === active)?.en ?? "Create post",
              )}
            </strong>
          </div>
          <div className="topbar-actions">
            <button className="language-button" onClick={toggle}>
              <Globe size={15} />
              {locale === "ar" ? "EN" : "عربي"}
            </button>
            <span className="topbar-separator" />
            {unlocked ? (
              <>
                <span className="user-control"><UserRound size={16} />{t("فريق النشر", "Publishing team")}</span>
                <button className="icon-button" aria-label={t("تسجيل الخروج", "Sign out")} disabled={logout.isPending} onClick={async () => {
                  try { await logout.mutateAsync({}); query.clear(); await router.navigate({ to: "/social", reloadDocument: true }); }
                  catch { setError(t("تعذر تسجيل الخروج.", "Sign out failed.")); }
                }}><LogOut size={17} /></button>
              </>
            ) : (
              <button
                className="login-button"
                onClick={() => { setLoginDestination(null); setLoginOpen(true); }}
              >
                <UserRound size={16} />
                {t("تسجيل الدخول", "Sign in")}
                <ArrowUpLeft size={14} />
              </button>
            )}
          </div>
        </header>
        {error && (
          <div role="alert" className="error-banner">
            {error}
          </div>
        )}
        <main className="main-content">{children}</main>
        <footer className="page-footer">
          <span>{t("أكتس لمواقع التواصل الاجتماعي", "ACTES Social Media")}</span>
          <span>{t("محتوى واحد. حضور أقوى.", "One post. A stronger presence.")}</span>
        </footer>
      </div>
    </div>
  );
}
