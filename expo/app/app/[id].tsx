import { Redirect, useLocalSearchParams, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppFrame } from "@/components/AppFrame";
import { getPhoneApp, phoneAppUrl } from "@/lib/app-list";
import { tick } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useThemeColors } from "@/lib/theme";

/** A background-free glyph that reads on any page: the ground's color drawn under the ink, slightly larger. */
function ContrastSymbol({ name, size }: { name: "arrow.right" | "arrow.clockwise"; size: number }) {
  const colors = useThemeColors();
  const halo = size + 6;
  return (
    <View style={{ width: halo, height: halo, alignItems: "center", justifyContent: "center" }}>
      <SymbolView
        {...symbolProps(name, { weight: "black" })}
        size={halo}
        tintColor={colors.background}
        style={{ position: "absolute", width: halo, height: halo }}
      />
      <SymbolView
        {...symbolProps(name, { weight: "bold" })}
        size={size}
        tintColor={colors.foreground}
        style={{ width: size, height: size }}
      />
    </View>
  );
}

export default function OpenedAppScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const app = getPhoneApp(id);
  const [stamp, setStamp] = useState(() => Date.now());
  const url = useMemo(() => (app ? phoneAppUrl(app, stamp) : ""), [app, stamp]);

  const stepBack = useRef<(() => boolean) | null>(null);

  const exit = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace("/");
  }, [router]);

  if (!app) return <Redirect href="/" />;

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <StatusBar style="auto" />
      <AppFrame url={url} reloadKey={stamp} onExit={exit} stepBack={stepBack} />

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="رجوع خطوة واحدة"
        className="items-center justify-center active:opacity-60"
        style={{ position: "absolute", top: insets.top, right: insets.right, width: 48, height: 48 }}
        onPress={() => {
          tick();
          // One step back inside the opened app; from its first screen, back to the list.
          if (!stepBack.current?.()) exit();
        }}
      >
        <ContrastSymbol name="arrow.right" size={24} />
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`تحديث ${app.name}`}
        className="items-center justify-center active:opacity-60"
        style={{ position: "absolute", bottom: insets.bottom, left: insets.left, width: 44, height: 44 }}
        onPress={() => {
          tick();
          setStamp(Date.now());
        }}
      >
        <ContrastSymbol name="arrow.clockwise" size={14} />
      </Pressable>
    </View>
  );
}
