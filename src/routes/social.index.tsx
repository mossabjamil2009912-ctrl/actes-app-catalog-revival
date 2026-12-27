import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/social/AppShell";
import { WorkspaceProvider } from "@/components/social/WorkspaceProvider";
import { z } from "zod";
import { workspaceOptions } from "@/lib/social/workspace";
import { PageError, PageNotFound } from "@/components/social/PageState";
import { Composer } from "@/components/social/Composer";
export const Route = createFileRoute("/social/")({
  validateSearch: z.object({
    draft: z.string().optional(),
    error: z.string().optional(),
    error_description: z.string().optional(),
  }),
  loader: ({ context }) =>
    context.social.unlocked ? context.queryClient.ensureQueryData(workspaceOptions()) : undefined,
  errorComponent: PageError,
  notFoundComponent: PageNotFound,
  head: () => ({
    meta: [
      { title: "إنشاء منشور | ACTES Social Media" },
      { name: "description", content: "أنشئ محتوى أكتس واختر منصاتك من مكان واحد." },
      { property: "og:title", content: "ACTES Social Media" },
      { property: "og:description", content: "محتوى واحد. حضور أقوى." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});
function Index() {
  const { draft, error, error_description } = Route.useSearch();
  return (
    <AppShell>
      {error && (
        <div role="alert" className="error-banner">
          لم يكتمل تسجيل الدخول. {error_description}
        </div>
      )}
      <WorkspaceProvider>
        {(data) => (
          <Composer
            key={draft ?? "new"}
            data={data}
            initialPost={data.posts.find((p) => p.id === draft && p.status === "draft") ?? null}
          />
        )}
      </WorkspaceProvider>
    </AppShell>
  );
}
