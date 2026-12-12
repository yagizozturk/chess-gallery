import { Stack } from "expo-router";

import { playColors } from "@/theme";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: playColors.wall },
      }}
    />
  );
}
