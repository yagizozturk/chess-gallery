import { Tabs } from "expo-router/js-tabs";

import { TabBar } from "@/components/tab-bar";

// A JS tab bar, drawn by the app (components/tab-bar.tsx): the native one cannot take the dark rounded
// bar and the full-colour icons of the design.
export default function TabsLayout() {
  return (
    <Tabs tabBar={(props) => <TabBar {...props} />} screenOptions={{ headerShown: false }}>
      <Tabs.Screen name="index" />
      <Tabs.Screen name="gallery" />
      <Tabs.Screen name="leaderboard" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
