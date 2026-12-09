import { NativeTabs } from "expo-router/native-tabs";

import { colors } from "@/theme";

export default function TabsLayout() {
  return (
    <NativeTabs
      tintColor={colors.goldDark}
      backgroundColor={colors.surface}
      iconColor={{ default: colors.navySoft, selected: colors.goldDark }}
      labelStyle={{ default: { color: colors.navySoft }, selected: { color: colors.goldDark } }}
    >
      <NativeTabs.Trigger name="index">
        <NativeTabs.Trigger.Label>Harita</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "map", selected: "map.fill" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="gallery">
        <NativeTabs.Trigger.Label>Galerim</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "photo.artframe", selected: "photo.artframe" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="leaderboard">
        <NativeTabs.Trigger.Label>Sıralama</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "trophy", selected: "trophy.fill" }} />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="profile">
        <NativeTabs.Trigger.Label>Profil</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf={{ default: "person.crop.circle", selected: "person.crop.circle.fill" }} />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
