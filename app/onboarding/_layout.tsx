import { Stack } from "expo-router";

import { lightStatusBar } from "@/lib/status-bar";
import { playColors } from "@/theme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        ...lightStatusBar,
        contentStyle: { backgroundColor: playColors.wall },
      }}
    />
  );
}
