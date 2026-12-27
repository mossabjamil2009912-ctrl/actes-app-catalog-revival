import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/social/AppShell";
import { WorkspaceProvider } from "@/components/social/WorkspaceProvider";
import { AnalyticsPage } from "@/components/social/AnalyticsPage";
import { PageError, PageNotFound } from "@/components/social/PageState";
import { workspaceOptions } from "@/lib/social/workspace";
import { pageMeta } from "@/lib/social/page-meta";
export const Route = createFileRoute("/social/analytics")({
  beforeLoad: ({ context }) => {
    if (!context.social.unlocked) throw redirect({ to: "/social" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceOptions()),
  head: () => pageMeta("الإحصائيات"),
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
  component: Page,
});
function Page() {
  return (
    <AppShell active="/social/analytics">
      <WorkspaceProvider>{(data) => <AnalyticsPage data={data} />}</WorkspaceProvider>
    </AppShell>
  );
}
