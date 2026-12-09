import {
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  useFonts,
} from "@expo-google-fonts/cormorant-garamond";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider } from "@/features/auth/auth-provider";
import { useAppRouteState } from "@/features/auth/use-app-route-state";
import { queryClient } from "@/lib/query-client";
import { colors, fonts } from "@/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    CormorantGaramond_500Medium_Italic,
    CormorantGaramond_600SemiBold,
    CormorantGaramond_700Bold,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SafeAreaProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </SafeAreaProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}

// Routing with Stack.Protected: when a guard turns false its screens leave the history and the
// player lands on the first screen allowed. Only one group is open at a time.
function RootNavigator() {
  const { state, error } = useAppRouteState();

  useEffect(() => {
    if (state !== "loading" || error) SplashScreen.hide();
  }, [state, error]);

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: colors.background },
        headerStyle: { backgroundColor: colors.background },
        headerTintColor: colors.navy,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 22 },
        headerShadowVisible: false,
      }}
    >
      <Stack.Protected guard={state === "app"}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" options={{ headerShown: true, title: "Ayarlar", headerBackTitle: "Profil" }} />
      </Stack.Protected>

      <Stack.Protected guard={state === "onboarding"}>
        <Stack.Screen name="onboarding" />
      </Stack.Protected>

      <Stack.Protected guard={state === "loading"}>
        <Stack.Screen name="loading" />
      </Stack.Protected>

      {/* OAuth (Google link) returns here; the auth session has already handled the URL. */}
      <Stack.Screen name="auth/callback" />
    </Stack>
  );
}
