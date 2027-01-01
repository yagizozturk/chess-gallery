import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from "@expo-google-fonts/fredoka";
import { LilitaOne_400Regular } from "@expo-google-fonts/lilita-one";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, View } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import "@/i18n";
import { ToastProvider } from "@/components/toast";
import { AuthProvider } from "@/features/auth/auth-provider";
import { useAppRouteState } from "@/features/auth/use-app-route-state";
import { BasicsSync } from "@/features/basics/basics-sync";
import { OfflineSync } from "@/features/offline/offline-sync";
import { useFirstOpenWaiting } from "@/features/onboarding/first-open";
import { useActiveDays } from "@/features/review/review";
import { setUpAudioSession } from "@/features/sound/audio-session";
import { AppSplash, useSplashIsUp } from "@/features/splash/app-splash";
import { initErrorTracking, withErrorTracking } from "@/lib/error-tracking";
import { watchNetwork } from "@/lib/network";
import { persistOptions, queryClient } from "@/lib/query-client";
import { lightStatusBar } from "@/lib/status-bar";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
// Before anything renders, so a crash on the first screen is reported too (specs/029).
initErrorTracking();
// The connection drives React Query from the start (specs/030-offline-play).
watchNetwork();
// Quiet in silent mode, and the player's music goes on (specs/031-character-voice).
setUpAudioSession();

export default withErrorTracking(RootLayout);

function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fredoka_500Medium,
    Fredoka_600SemiBold,
    Fredoka_700Bold,
    LilitaOne_400Regular,
  });
  if (!fontsLoaded && !fontError) return null;

  return (
    <GestureHandlerRootView style={styles.root}>
      {/* The profile and the journey are kept on the device, so the app opens offline (specs/030). */}
      <PersistQueryClientProvider client={queryClient} persistOptions={persistOptions}>
        <AuthProvider>
          <SafeAreaProvider>
            <ToastProvider>
              <StatusBar style="light" />
              <RootNavigator />
            </ToastProvider>
          </SafeAreaProvider>
        </AuthProvider>
      </PersistQueryClientProvider>
    </GestureHandlerRootView>
  );
}

// Routing with Stack.Protected: when a guard turns false its screens leave the history and the
// player lands on the first screen allowed. Only one group is open at a time.
function RootNavigator() {
  const { state, failed, offline } = useAppRouteState();
  const firstOpenWaiting = useFirstOpenWaiting();
  const splashIsUp = useSplashIsUp();
  // The days the app is used, for the review prompt (specs/029).
  useActiveDays();

  return (
    <View style={styles.root}>
      <Stack
        // Every screen draws its own header on the dark wall (components/screen-header.tsx). Light status bar
        // text: on iOS each screen sets it (UIViewControllerBasedStatusBarAppearance), and without this a
        // screen falls back to the system's dark text (not in Expo Go: src/lib/status-bar.ts).
        // The first screen does not slide in: it would show through the splash, which fades away over it.
        screenOptions={{
          headerShown: false,
          ...lightStatusBar,
          contentStyle: { backgroundColor: colors.background },
          animation: splashIsUp ? "none" : "default",
        }}
      >
        <Stack.Protected guard={state === "app"}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="licenses" />
          <Stack.Screen name="pieces" />
          <Stack.Screen
            name="puzzle/[chapterId]"
            // No swipe back: leaving a puzzle goes through "Give up" (saved as abandoned).
            options={{ animation: "slide_from_bottom", gestureEnabled: false }}
          />
          {/* No swipe back: the board takes the touch. Skip leaves it (specs/036-bonus-games). */}
          <Stack.Screen name="bonus/[wheelId]" options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
          {/* The same: the board takes the touch, the back button leaves (specs/038-learn-the-basics). */}
          <Stack.Screen name="lesson/[lessonId]" options={{ animation: "slide_from_bottom", gestureEnabled: false }} />
        </Stack.Protected>

        <Stack.Protected guard={state === "onboarding"}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>

        <Stack.Protected guard={state === "loading"}>
          <Stack.Screen name="loading" />
        </Stack.Protected>
      </Stack>
      {/* Offline play's background work: the sync, the pack. After the first puzzle has opened: the pack keeps
          the server busy with this player for a second or two. */}
      <OfflineSync active={state === "app" && !firstOpenWaiting} />
      {/* How the lessons ended, for a player new to chess. */}
      <BasicsSync active={state === "app"} />
      {/* After a cold start: the logo over the first screen until the app knows where to go. */}
      <AppSplash ready={state !== "loading" || failed || offline} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
