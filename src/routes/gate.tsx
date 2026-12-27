import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { AppGate } from "@/components/AppGate";
import { GATE_OPEN_MESSAGE } from "@/lib/app-gate";
import { isPhoneApp } from "@/lib/phone-app";
import { useServerFn } from "@tanstack/react-start";
import { ORDER_PASS_MESSAGE } from "@/lib/launcher-order";
import { getLauncherOrderPass } from "@/lib/launcher-order.functions";

export const Route = createFileRoute("/gate")({
  head: () => ({
    meta: [
      { title: "رمز الدخول | ACTES" },
      { name: "description", content: "أدخل رمز الدخول لفتح تطبيقات أكتس." },
      { property: "og:title", content: "رمز الدخول | ACTES" },
      { property: "og:description", content: "أدخل رمز الدخول لفتح تطبيقات أكتس." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GatePage,
});

function GatePage() {
  return (
    <AppGate>
      <Opened />
    </AppGate>
  );
}

/** Tells the phone app the code was accepted; in a browser, continues to the app list. */
function Opened() {
  const navigate = useNavigate();
  const getPass = useServerFn(getLauncherOrderPass);
  useEffect(() => {
    const native = (window as { ReactNativeWebView?: { postMessage: (message: string) => void } }).ReactNativeWebView;
    const post = native ? (message: string) => native.postMessage(message) : window.parent !== window ? (message: string) => window.parent.postMessage(message, "*") : null;
    if (!post) {
      if (!isPhoneApp(navigator.userAgent)) void navigate({ to: "/", replace: true });
      return;
    }
    // The pass goes first: the phone app closes this page as soon as it hears the open message.
    void getPass()
      .then(({ pass }) => {
        if (pass) post(ORDER_PASS_MESSAGE + pass);
      })
      .catch(() => {})
      .finally(() => post(GATE_OPEN_MESSAGE));
  }, [navigate, getPass]);
  return (
    <main dir="rtl" className="flex min-h-screen items-center justify-center bg-background p-6">
      <p role="status" className="text-sm text-muted-foreground">تم فتح التطبيق.</p>
    </main>
  );
}
