import { createFileRoute, Outlet } from "@tanstack/react-router";
import { LocaleProvider } from "@/components/social/Locale";
import { PublisherAccessProvider } from "@/components/social/PublisherAccess";
import { getPublisherSession } from "@/lib/social/publisher.functions";

// Social media app shell: every /social page shares the password session and language.
export const Route = createFileRoute("/social")({
  headers: () => ({ "Cache-Control": "private, no-store" }),
  beforeLoad: async () => ({ social: await getPublisherSession().catch(() => ({ unlocked: false })) }),
  component: SocialLayout,
});

function SocialLayout() {
  const { social } = Route.useRouteContext();
  return (
    <PublisherAccessProvider unlocked={social.unlocked}>
      <LocaleProvider>
        <Outlet />
      </LocaleProvider>
    </PublisherAccessProvider>
  );
}
