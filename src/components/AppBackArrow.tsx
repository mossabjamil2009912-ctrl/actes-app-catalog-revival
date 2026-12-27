import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";

/** The one way back to the app list on screens with no back arrow of their own; hidden inside the phone app, which draws its own. */
export function AppBackArrow() {
  return (
    <Link
      to="/"
      replace
      aria-label="الرجوع إلى تطبيقات أكتس"
      title="الرجوع إلى تطبيقات أكتس"
      className="desk-app-back app-exit fixed top-[max(0.5rem,env(safe-area-inset-top))] right-[max(0.5rem,env(safe-area-inset-right))] z-[80] flex size-11 items-center justify-center text-viewer-exit mix-blend-difference"
    >
      <ArrowRight className="size-6" strokeWidth={2.5} aria-hidden="true" />
    </Link>
  );
}
