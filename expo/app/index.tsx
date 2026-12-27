import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { type LayoutChangeEvent, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { GestureDetector, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { AppFrame } from "@/components/AppFrame";
import { appIcons } from "@/components/app-icons";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { GATE_OPEN_MESSAGE, type PhoneApp, phoneApps, phoneGateUrl } from "@/lib/app-list";
import { applyOrder, cachedOrder, fetchOrder, saveOrder, swapPlaces, takeOrderPass } from "@/lib/app-order";
import { impact, tick } from "@/lib/haptics";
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
      // The pass to save a new order arrives just before the open message.
      if (takeOrderPass(message)) return;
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

interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** One app in the list: held down, it follows the finger; let go over another app, the two swap places. */
function MovableTile({
  moving,
  onLift,
  onDrop,
  onLayout,
  children,
}: {
  moving: boolean;
  onLift: () => void;
  onDrop: (dx: number, dy: number) => void;
  onLayout: (event: LayoutChangeEvent) => void;
  children: ReactNode;
}) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const lift = useSharedValue(1);
  const pan = usePanGesture({
    runOnJS: true,
    activateAfterLongPress: 350,
    onActivate: () => {
      lift.value = withSpring(1.08);
      onLift();
    },
    onUpdate: (event) => {
      x.value = event.translationX;
      y.value = event.translationY;
    },
    onDeactivate: (event) => {
      lift.value = withSpring(1);
      // The tile is drawn in its new place at once, so it settles from where the finger left it.
      x.value = withSpring(0);
      y.value = withSpring(0);
      onDrop(event.canceled ? 0 : event.translationX, event.canceled ? 0 : event.translationY);
    },
  });
  const style = useAnimatedStyle(() => ({
    transform: [{ translateX: x.value }, { translateY: y.value }, { scale: lift.value }],
  }));
  return (
    <GestureDetector gesture={pan}>
      <Animated.View onLayout={onLayout} style={[{ zIndex: moving ? 10 : 0 }, style]}>
        {children}
      </Animated.View>
    </GestureDetector>
  );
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
  // One order for every device: the last one this phone saw first, then the one saved on the site.
  const toast = useToast();
  const [order, setOrder] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    void cachedOrder().then((cached) => {
      if (live && cached.length) setOrder((current) => (current.length ? current : cached));
    });
    void fetchOrder().then((saved) => {
      if (live && saved) setOrder(saved);
    });
    return () => {
      live = false;
    };
  }, []);
  const apps = applyOrder(phoneApps, order);
  const rows: PhoneApp[][] = [];
  for (let start = 0; start < apps.length; start += columns) rows.push(apps.slice(start, start + columns));

  const [moving, setMoving] = useState<string | null>(null);
  const movedAt = useRef(0);
  const tileFrames = useRef(new Map<string, Frame>());
  const rowTops = useRef(new Map<number, number>());
  const centre = (id: string) => {
    const frame = tileFrames.current.get(id);
    const row = Math.floor(apps.findIndex((app) => app.id === id) / columns);
    if (!frame) return null;
    // Only distances between tiles matter: across is the tile's own place, down is its row's, which holds on the phone and in a browser alike.
    return { x: frame.x + frame.width / 2, y: (rowTops.current.get(row) ?? 0) + tile / 2 };
  };
  const drop = (id: string, dx: number, dy: number) => {
    setMoving(null);
    movedAt.current = Date.now();
    const from = centre(id);
    if (!from) return;
    let target: string | null = null;
    let nearest = tile * 0.6;
    for (const app of apps) {
      const at = app.id === id ? null : centre(app.id);
      if (!at) continue;
      const distance = Math.hypot(at.x - (from.x + dx), at.y - (from.y + dy));
      if (distance < nearest) {
        nearest = distance;
        target = app.id;
      }
    }
    if (!target) return;
    const before = apps.map((app) => app.id);
    const next = swapPlaces(before, id, target);
    setOrder(next);
    impact();
    void saveOrder(next).then((saved) => {
      if (saved) return;
      setOrder(before);
      toast.show({ message: "تعذّر حفظ ترتيب التطبيقات" });
    });
  };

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
              style={{ gap: space.item, paddingVertical: space.stack, zIndex: row.some((app) => app.id === moving) ? 10 : 0 }}
              onLayout={(event) => {
                rowTops.current.set(index, event.nativeEvent.layout.y);
              }}
            >
              {row.map((app) => (
                <MovableTile
                  key={app.id}
                  moving={moving === app.id}
                  onLift={() => {
                    impact();
                    setMoving(app.id);
                  }}
                  onDrop={(dx, dy) => drop(app.id, dx, dy)}
                  onLayout={(event) => {
                    tileFrames.current.set(app.id, event.nativeEvent.layout);
                  }}
                >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`فتح التطبيق: ${app.name}`}
                  className="items-center active:opacity-60"
                  style={{ width: tile, minHeight: 44, paddingVertical: space.stack }}
                  onPress={() => {
                    // Letting go of a moved app must not open it.
                    if (moving || Date.now() - movedAt.current < 400) return;
                    tick();
                    router.push({ pathname: "/app/[id]", params: { id: app.id } });
                  }}
                >
                  <View
                    // The picture never takes the touch itself: a browser would start dragging the image instead of the app.
                    pointerEvents="none"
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
                </MovableTile>
              ))}
            </View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
