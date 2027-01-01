import { Image, type ImageSource } from "expo-image";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";

import { AppText } from "@/components/app-text";
import { useFirstOpenWaiting } from "@/features/onboarding/first-open";
import { playFonts, spacing, tabBarColors } from "@/theme";

const ICON = 42;
const BAR = 78;
/** The bar's height above the safe area: the bar and the gap over it. */
export const TAB_BAR_HEIGHT = BAR + spacing.sm;
// The bar's height is fixed, so its labels may only grow so much.
const MAX_FONT_SCALE = 1.2;

type TabName = "index" | "gallery" | "leaderboard" | "profile";

const TABS: Record<TabName, { label: "tabs.map" | "tabs.gallery" | "tabs.leaderboard" | "tabs.profile"; icon: ImageSource }> = {
  index: { label: "tabs.map", icon: require("../../assets/icons/icon-map.png") },
  gallery: { label: "tabs.gallery", icon: require("../../assets/icons/icon-gallery.png") },
  leaderboard: { label: "tabs.leaderboard", icon: require("../../assets/icons/icon-leader.png") },
  profile: { label: "tabs.profile", icon: require("../../assets/icons/icon-profile.png") },
};

/**
 * The tab bar: a dark rounded bar on the map's wall, full-colour icons with their names under them, the
 * open tab on a lighter purple. Sits under the screens, not over them. Silent: no click between tabs.
 * Not there while the first puzzle is about to open over the map (specs/037-first-open).
 */
export function TabBar({ state, emitter, navigateToTab, insets }: BottomTabBarProps) {
  const { t } = useTranslation();
  if (useFirstOpenWaiting()) return null;
  return (
    <View style={[styles.wall, { paddingBottom: Math.max(insets.bottom - spacing.md, spacing.md) }]}>
      <View style={styles.bar} role="tablist">
        {state.routes.map((route, index) => {
          const tab = TABS[route.name as TabName];
          if (!tab) return null;
          const focused = index === state.index;
          const onPress = () => {
            const event = emitter.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
            if (!focused && !event.defaultPrevented) navigateToTab(route.key);
          };
          return (
            <Pressable
              key={route.key}
              onPress={onPress}
              onLongPress={() => emitter.emit({ type: "tabLongPress", target: route.key })}
              role="tab"
              accessibilityState={{ selected: focused }}
              style={({ pressed }) => [styles.tab, focused && styles.selected, pressed && styles.pressed]}
            >
              <Image source={tab.icon} style={styles.icon} contentFit="contain" />
              <AppText style={styles.label} numberOfLines={1} maxFontSizeMultiplier={MAX_FONT_SCALE}>
                {t(tab.label)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wall: { backgroundColor: tabBarColors.wall, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  bar: {
    height: BAR,
    flexDirection: "row",
    padding: 6,
    gap: 4,
    borderRadius: 26,
    borderWidth: 1.5,
    borderColor: tabBarColors.border,
    backgroundColor: tabBarColors.bar,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", borderRadius: 20 },
  selected: { backgroundColor: tabBarColors.selected },
  icon: { width: ICON, height: ICON, marginBottom: -2 },
  label: { fontFamily: playFonts.bodyBold, fontSize: 13, lineHeight: 16, color: tabBarColors.label },
  pressed: { transform: [{ scale: 0.95 }] },
});
