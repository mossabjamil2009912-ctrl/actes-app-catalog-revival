import { useSuspenseQuery } from "@tanstack/react-query";
import { workspaceOptions, emptyWorkspace, type Workspace } from "@/lib/social/workspace";
import { useWorkspaceSession } from "./PublisherAccess";
import { type ReactNode } from "react";
function SignedInWorkspace({ children }: { children: (data: Workspace) => ReactNode }) {
  const { data } = useSuspenseQuery(workspaceOptions());
  return children(data);
}
export function WorkspaceProvider({ children }: { children: (data: Workspace) => ReactNode }) {
  const session = useWorkspaceSession();
  return session ? <SignedInWorkspace>{children}</SignedInWorkspace> : children(emptyWorkspace);
}
