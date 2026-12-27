import { queryOptions } from "@tanstack/react-query";
import { getWorkspace } from "./workspace.functions";
export const workspaceOptions = () =>
  queryOptions({ queryKey: ["workspace"], queryFn: () => getWorkspace(), staleTime: 15000 });
export type Workspace = Awaited<ReturnType<typeof getWorkspace>>;
export const emptyWorkspace: Workspace = {
  roles: [],
  posts: [],
  accounts: [],
  media: [],
  timezone: null,
  telegramReady: false,
  schedulerReady: false,
};
