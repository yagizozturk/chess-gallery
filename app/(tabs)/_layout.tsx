import { NativeTabs } from "expo-router/native-tabs";
import type { AndroidSymbol } from "expo-symbols";
import type { ImageSourcePropType } from "react-native";
import { useTranslation } from "react-i18next";

import { colors } from "@/theme";

// iOS: pre-coloured PNGs (scripts/generate-tab-icons.ts) drawn with renderingMode "original", because the
// iOS 26 glass tab bar ignores the unselected icon colour. Android: Material Symbols tinted by iconColor.
const TABS: {
  name: "index" | "gallery" | "leaderboard" | "profile";
  label: "tabs.map" | "tabs.gallery" | "tabs.leaderboard" | "tabs.profile";
  src: { default: ImageSourcePropType; selected: ImageSourcePropType };
  md: { default: AndroidSymbol; selected: AndroidSymbol };
}[] = [
  {
    name: "index",
    label: "tabs.map",
    src: { default: require("../../assets/tab-icons/map-default.png"), selected: require("../../assets/tab-icons/map-selected.png") },
    md: { default: "map", selected: "map" },
  },
  {
    name: "gallery",
    label: "tabs.gallery",
    src: { default: require("../../assets/tab-icons/gallery-default.png"), selected: require("../../assets/tab-icons/gallery-selected.png") },
    md: { default: "photo_frame", selected: "photo_frame" },
  },
  {
    name: "leaderboard",
    label: "tabs.leaderboard",
    src: { default: require("../../assets/tab-icons/leaderboard-default.png"), selected: require("../../assets/tab-icons/leaderboard-selected.png") },
    md: { default: "emoji_events", selected: "emoji_events" },
  },
  {
    name: "profile",
    label: "tabs.profile",
    src: { default: require("../../assets/tab-icons/profile-default.png"), selected: require("../../assets/tab-icons/profile-selected.png") },
    md: { default: "account_circle", selected: "account_circle" },
  },
];

export default function TabsLayout() {
  const { t } = useTranslation();
  return (
    <NativeTabs
      tintColor={colors.goldDark}
      backgroundColor={colors.surface}
      iconColor={{ default: colors.navySoft, selected: colors.goldDark }}
      labelStyle={{ default: { color: colors.navySoft }, selected: { color: colors.goldDark } }}
      indicatorColor={colors.goldLight}
    >
      {TABS.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Label>{t(tab.label)}</NativeTabs.Trigger.Label>
          <NativeTabs.Trigger.Icon src={tab.src} md={tab.md} renderingMode="original" />
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
