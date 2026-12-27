import { createElement, useEffect } from "react";
import { View } from "react-native";

import { SITE_ORIGIN } from "@/lib/app-list";

import type { AppFrameProps } from "./AppFrame.shared";

/** The browser stand-in for the phone's page view. */
export function AppFrame({ url, reloadKey, onMessage }: AppFrameProps) {
  useEffect(() => {
    if (!onMessage) return;
    const listen = (event: MessageEvent) => {
      if (event.origin === SITE_ORIGIN && typeof event.data === "string") onMessage(event.data);
    };
    window.addEventListener("message", listen);
    return () => window.removeEventListener("message", listen);
  }, [onMessage]);
  return (
    <View className="flex-1 bg-background">
      {createElement("iframe", {
        key: reloadKey,
        // The browser cannot name itself as the phone app, so the address tells the page to hide its own arrows.
        src: `${url}${url.includes("?") ? "&" : "?"}actesPhone=1`,
        title: "ACTES",
        allow: "microphone; camera; clipboard-write; fullscreen",
        style: { flex: 1, width: "100%", height: "100%", border: 0 },
      })}
    </View>
  );
}
