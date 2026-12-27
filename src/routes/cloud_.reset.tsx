import { createFileRoute, redirect } from "@tanstack/react-router";

// Passwords are now reset from the sign-in page itself; old links land on the welcome page.
export const Route = createFileRoute("/cloud_/reset")({
  beforeLoad: () => {
    throw redirect({ to: "/cloud", replace: true });
  },
});
