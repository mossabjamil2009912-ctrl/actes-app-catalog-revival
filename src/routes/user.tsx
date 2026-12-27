import { createFileRoute } from "@tanstack/react-router";
import { TeamQuoteEntry } from "@/components/desk/TeamQuoteEntry";
import { FrontendRedirect } from "@/components/desk/FrontendRedirect";
import logoAsset from "@/assets/desk/actes-logo.png.local.json";
const logo = logoAsset.url;

export const Route = createFileRoute("/user")({
  head: () => ({
    meta: [
      { title: "ACTES — إنشاء عرض سعر" },
      { name: "description", content: "إنشاء عرض سعر لمنظومة طاقة شمسية من أكتس." },
      { property: "og:title", content: "ACTES — إنشاء عرض سعر" },
      { property: "og:description", content: "إنشاء عرض سعر لمنظومة طاقة شمسية من أكتس." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: UserPage,
});

// Shared team entry opens quotes and reports, never private administrator access.
function UserPage() {
  return (
    <div
      dir="rtl"
      className="flex min-h-screen flex-col bg-background lg:h-screen lg:overflow-hidden"
    >
      <FrontendRedirect />
      <header className="flex shrink-0 items-center justify-center border-b border-border px-4 py-3">
        <span className="logo-fx">
          <img src={logo} alt="ACTES أكتس" className="h-10 w-auto" />
        </span>
      </header>
      <div className="min-h-0 flex-1">
        <TeamQuoteEntry />
      </div>
    </div>
  );
}
