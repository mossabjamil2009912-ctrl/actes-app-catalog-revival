// The unified project always serves Customer Desk from its own current origin, so a saved
// "frontend URL" must never move visitors to another deployment.
export function FrontendRedirect() {
  return null;
}
