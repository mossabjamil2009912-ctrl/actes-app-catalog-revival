import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppFrame } from "@/components/AppFrame";
import { appIcons } from "@/components/app-icons";
import { Text } from "@/components/ui/Text";
import { GATE_OPEN_MESSAGE, type PhoneApp, phoneApps, phoneGateUrl } from "@/lib/app-list";
import { tick } from "@/lib/haptics";
import { READABLE_WIDTH } from "@/lib/layout";
import { space, useAppColorScheme } from "@/lib/theme";

const LOGO_RATIO = 772 / 349;

/** The entry code, asked by the site itself so the same entry opens every ACTES app inside the phone app. */
function EntryCodeScreen({ onOpen }: { onOpen: () => void }) {
  const insets = useSafeAreaInsets();
  const [stamp] = useState(() => Date.now());
  const stepBack = useRef<(() => boolean) | null>(null);
  const stay = useCallback(() => {}, []);
  const onMessage = useCallback(
    (message: string) => {
      if (message === GATE_OPEN_MESSAGE) onOpen();
    },
    [onOpen],
  );
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <AppFrame url={phoneGateUrl(stamp)} reloadKey={stamp} onExit={stay} stepBack={stepBack} onMessage={onMessage} />
    </View>
  );
}

export default function AppListScreen() {
  // Asked again each time the phone app starts; the site remembers this phone, so it opens at once after the first entry.
  const [open, setOpen] = useState(false);
  const enter = useCallback(() => setOpen(true), []);
  if (!open) return <EntryCodeScreen onOpen={enter} />;
  return <AppList />;
}

function AppList() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const scheme = useAppColorScheme();
  const { width } = useWindowDimensions();
  const logo = scheme === "dark" ? require("../assets/logo-dark.png") : require("../assets/logo-light.png");

  const column = Math.min(width, READABLE_WIDTH) - space.margin * 2;
  const columns = column >= 560 ? 4 : 3;
  const tile = Math.floor((column - space.item * (columns - 1)) / columns);
  const icon = Math.min(tile - space.stack * 2, 104);
  const rows: PhoneApp[][] = [];
  for (let start = 0; start < phoneApps.length; start += columns) rows.push(phoneApps.slice(start, start + columns));

  return (
    <View className="flex-1 bg-background">
      {/* The logo again, faint, behind the list: the same watermark actes.app carries. */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + space.group, alignItems: "center" }}
      >
        <Image
          source={logo}
          contentFit="contain"
          style={{ width: Math.min(width * 0.82, 520), aspectRatio: LOGO_RATIO, opacity: 0.07 }}
        />
      </View>

      <ScrollView
        contentContainerStyle={{
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.pause,
          paddingHorizontal: space.margin,
          alignItems: "center",
        }}
      >
        <Image
          source={logo}
          contentFit="contain"
          accessibilityLabel="أكتس لأنظمة الطاقة وحلولها"
          style={{ width: 168, aspectRatio: LOGO_RATIO }}
        />

        <View accessibilityLabel="تطبيقات أكتس" style={{ width: column, marginTop: space.pause }}>
          {rows.map((row, index) => (
            <View
              key={row[0]?.id ?? index}
              // A line closes every row that has another row under it.
              className={index < rows.length - 1 ? "flex-row-reverse justify-start border-b border-border" : "flex-row-reverse justify-start"}
              style={{ gap: space.item, paddingVertical: space.stack }}
            >
              {row.map((app) => (
                <Pressable
                  key={app.id}
                  accessibilityRole="button"
                  accessibilityLabel={`فتح التطبيق: ${app.name}`}
                  className="items-center active:opacity-60"
                  style={{ width: tile, minHeight: 44, paddingVertical: space.stack }}
                  onPress={() => {
                    tick();
                    router.push({ pathname: "/app/[id]", params: { id: app.id } });
                  }}
                >
                  <View
                    className="overflow-hidden rounded-card border-hairline border-border bg-card"
                    style={{ width: icon, height: icon }}
                  >
                    <Image source={appIcons[app.icon]} contentFit="cover" style={{ flex: 1 }} />
                  </View>
                  <Text
                    className="mt-2 text-center text-[13px] font-bold leading-[19px] text-foreground"
                    style={{ writingDirection: app.name === "ACTES Cloud" ? "ltr" : "rtl", width: tile }}
                  >
                    {app.name}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
