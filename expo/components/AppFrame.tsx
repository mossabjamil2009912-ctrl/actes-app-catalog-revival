import { type ComponentType, type RefAttributes, useCallback, useEffect, useRef, useState } from "react";
import { BackHandler, Linking, Pressable, TurboModuleRegistry, View } from "react-native";
import type { WebView as WebViewInstance, WebViewProps } from "react-native-webview";

import { Text } from "@/components/ui/Text";
import { linkAction } from "@/lib/app-list";
import { useThemeColors } from "@/lib/theme";

import type { AppFrameProps } from "./AppFrame.shared";

// The page view is native code: an older installed shell may not carry it, so never import it at the top.
const hasPageView: boolean = Boolean(TurboModuleRegistry.get("RNCWebViewModule"));
const WebView: ComponentType<WebViewProps & RefAttributes<WebViewInstance>> | null = hasPageView
  ? (require("react-native-webview").WebView as ComponentType<WebViewProps & RefAttributes<WebViewInstance>>)
  : null;

function LoadingShape() {
  return (
    <View className="absolute inset-0 gap-item bg-background p-margin" pointerEvents="none">
      <View className="h-[44px] w-2/3 self-end rounded-control bg-muted" />
      <View className="h-[120px] rounded-card bg-muted" />
      <View className="h-[64px] rounded-card bg-muted" />
      <View className="h-[64px] rounded-card bg-muted" />
    </View>
  );
}

function Notice({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View className="absolute inset-0 items-center justify-center gap-inset bg-background p-margin">
      <Text className="text-center text-[17px] leading-[26px] text-foreground" style={{ writingDirection: "rtl" }}>
        {message}
      </Text>
      {onRetry ? (
        <Pressable
          accessibilityRole="button"
          className="min-h-[48px] min-w-[140px] items-center justify-center rounded-control bg-primary px-6 active:opacity-80"
          onPress={onRetry}
        >
          <Text className="text-[17px] font-bold text-primary-foreground">إعادة المحاولة</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

/** One ACTES app, opened inside the phone app with its sign-in, voice and files working as on actes.app. */
export function AppFrame({ url, reloadKey, onExit, stepBack, onMessage }: AppFrameProps) {
  const colors = useThemeColors();
  const view = useRef<WebViewInstance>(null);
  const canGoBack = useRef(false);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setLoading(true);
    setFailed(false);
    canGoBack.current = false;
  }, [reloadKey, attempt]);

  // The on-screen arrow and the phone's back button share one step: back inside the opened app first, then the list.
  useEffect(() => {
    const step = () => {
      if (!canGoBack.current) return false;
      view.current?.goBack();
      return true;
    };
    stepBack.current = step;
    const subscription = BackHandler.addEventListener("hardwareBackPress", step);
    return () => {
      stepBack.current = null;
      subscription.remove();
    };
  }, [stepBack]);

  const route = useCallback(
    (target: string) => {
      const action = linkAction(target);
      if (action === "leave-app") {
        Linking.openURL(target).catch(() => {});
        return false;
      }
      if (action === "back-to-list") {
        onExit();
        return false;
      }
      return true;
    },
    [onExit],
  );

  if (!WebView) {
    return <Notice message="هذه النسخة من التطبيق لا تستطيع فتح صفحات أكتس. حدّث التطبيق من المتجر ثم افتحه من جديد." />;
  }

  return (
    <View className="flex-1 bg-background">
      <WebView
        key={`${reloadKey}-${attempt}`}
        ref={view}
        source={{ uri: url }}
        style={{ flex: 1, backgroundColor: colors.background }}
        applicationNameForUserAgent="ACTESApp/1.0"
        javaScriptEnabled
        domStorageEnabled
        sharedCookiesEnabled
        thirdPartyCookiesEnabled
        allowsInlineMediaPlayback
        mediaPlaybackRequiresUserAction={false}
        mediaCapturePermissionGrantType="grant"
        allowsBackForwardNavigationGestures
        allowFileAccess
        setSupportMultipleWindows={false}
        onShouldStartLoadWithRequest={(request) => route(request.url)}
        onNavigationStateChange={(state) => {
          canGoBack.current = state.canGoBack;
          // In-page moves never ask first, so a return to the site's list is caught here.
          if (linkAction(state.url) === "back-to-list") onExit();
        }}
        {...(onMessage ? { onMessage: (event: { nativeEvent: { data: string } }) => onMessage(event.nativeEvent.data) } : {})}
        onLoadEnd={() => setLoading(false)}
        onError={() => {
          setLoading(false);
          setFailed(true);
        }}
        onHttpError={(event) => {
          if (event.nativeEvent.statusCode >= 500) setFailed(true);
        }}
      />
      {loading && !failed ? <LoadingShape /> : null}
      {failed ? (
        <Notice
          message="تعذّر فتح الصفحة. تأكد من اتصال الإنترنت ثم أعد المحاولة."
          onRetry={() => setAttempt((value) => value + 1)}
        />
      ) : null}
    </View>
  );
}
