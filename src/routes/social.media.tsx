import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/social/AppShell";
import { WorkspaceProvider } from "@/components/social/WorkspaceProvider";
import { MediaPage } from "@/components/social/MediaPage";
import { PageError, PageNotFound } from "@/components/social/PageState";
import { workspaceOptions } from "@/lib/social/workspace";
import { pageMeta } from "@/lib/social/page-meta";
export const Route = createFileRoute("/social/media")({
  beforeLoad: ({ context }) => {
    if (!context.social.unlocked) throw redirect({ to: "/social" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceOptions()),
  head: () => pageMeta("مكتبة الوسائط"),
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
  component: Page,
});
function Page() {
  return (
    <AppShell active="/social/media">
      <WorkspaceProvider>{(data) => <MediaPage data={data} />}</WorkspaceProvider>
    </AppShell>
  );
}
