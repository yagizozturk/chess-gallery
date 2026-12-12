import {
  CormorantGaramond_500Medium_Italic,
  CormorantGaramond_600SemiBold,
  CormorantGaramond_700Bold,
  useFonts,
} from "@expo-google-fonts/cormorant-garamond";
import { Fredoka_500Medium, Fredoka_600SemiBold } from "@expo-google-fonts/fredoka";
import { LilitaOne_400Regular } from "@expo-google-fonts/lilita-one";
import { QueryClientProvider } from "@tanstack/react-query";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "@/i18n";
import { ToastProvider } from "@/components/toast";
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
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    LilitaOne_400Regular,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SafeAreaProvider>
            <ToastProvider>
              <StatusBar style="dark" />
              <RootNavigator />
            </ToastProvider>
          </SafeAreaProvider>
        </AuthProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}

// Routing with Stack.Protected: when a guard turns false its screens leave the history and the
// player lands on the first screen allowed. Only one group is open at a time.
function RootNavigator() {
  const { t } = useTranslation();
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
        <Stack.Screen
          name="settings"
          options={{ headerShown: true, title: t("settings.title"), headerBackTitle: t("tabs.profile") }}
        />
        <Stack.Screen
          name="licenses"
          options={{ headerShown: true, title: t("licenses.title"), headerBackTitle: t("settings.title") }}
        />
        <Stack.Screen
          name="puzzle/[chapterId]"
          // No swipe back: leaving a puzzle goes through "Give up" (saved as abandoned).
          options={{ animation: "slide_from_bottom", gestureEnabled: false }}
        />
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

const styles = StyleSheet.create({ root: { flex: 1 } });
