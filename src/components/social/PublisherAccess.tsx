import { createContext, useContext, type ReactNode } from "react";
const PublisherContext = createContext(false);
export function PublisherAccessProvider({ unlocked, children }: { unlocked: boolean; children: ReactNode }) {
  return <PublisherContext value={unlocked}>{children}</PublisherContext>;
}
export function usePublisherAccess() {
  return useContext(PublisherContext);
}
/** One shared password opens the whole workspace; there are no personal accounts here. */
export function useWorkspaceSession() {
  return usePublisherAccess();
}
