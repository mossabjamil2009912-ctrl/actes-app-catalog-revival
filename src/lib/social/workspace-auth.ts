import { createMiddleware } from "@tanstack/react-start";
export const requireWorkspaceAuth = createMiddleware({ type: "function" }).server(async ({ next }) => {
  const { authorizeWorkspace } = await import("./workspace-auth.server");
  return next({ context: await authorizeWorkspace() });
});
