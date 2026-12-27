import { createFileRoute, redirect } from "@tanstack/react-router";
import { AppShell } from "@/components/social/AppShell";
import { WorkspaceProvider } from "@/components/social/WorkspaceProvider";
import { AccountsPage } from "@/components/social/AccountsPage";
import { PageError, PageNotFound } from "@/components/social/PageState";
import { workspaceOptions } from "@/lib/social/workspace";
import { pageMeta } from "@/lib/social/page-meta";
export const Route = createFileRoute("/social/accounts")({
  beforeLoad: ({ context }) => {
    if (!context.social.unlocked) throw redirect({ to: "/social" });
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(workspaceOptions()),
  head: () => pageMeta("الحسابات المرتبطة"),
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
  component: Page,
});
function Page() {
  return (
    <AppShell active="/social/accounts">
      <WorkspaceProvider>{(data) => <AccountsPage data={data} />}</WorkspaceProvider>
    </AppShell>
  );
}
