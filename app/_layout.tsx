import { Fredoka_500Medium, Fredoka_600SemiBold, Fredoka_700Bold, useFonts } from "@expo-google-fonts/fredoka";
import { LilitaOne_400Regular } from "@expo-google-fonts/lilita-one";
import { QueryClientProvider } from "@tanstack/react-query";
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
import { useActiveDays } from "@/features/review/review";
import { AppSplash } from "@/features/splash/app-splash";
import { initErrorTracking, withErrorTracking } from "@/lib/error-tracking";
import { queryClient } from "@/lib/query-client";
import { lightStatusBar } from "@/lib/status-bar";
import { colors } from "@/theme";

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
// Before anything renders, so a crash on the first screen is reported too (specs/029).
initErrorTracking();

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
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <SafeAreaProvider>
            <ToastProvider>
              <StatusBar style="light" />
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
  const { state, error } = useAppRouteState();
  // The days the app is used, for the review prompt (specs/029).
  useActiveDays();

  return (
    <View style={styles.root}>
      <Stack
        // Every screen draws its own header on the dark wall (components/screen-header.tsx). Light status bar
        // text: on iOS each screen sets it (UIViewControllerBasedStatusBarAppearance), and without this a
        // screen falls back to the system's dark text (not in Expo Go: src/lib/status-bar.ts).
        screenOptions={{ headerShown: false, ...lightStatusBar, contentStyle: { backgroundColor: colors.background } }}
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
        </Stack.Protected>

        <Stack.Protected guard={state === "onboarding"}>
          <Stack.Screen name="onboarding" />
        </Stack.Protected>

        <Stack.Protected guard={state === "loading"}>
          <Stack.Screen name="loading" />
        </Stack.Protected>
      </Stack>
      {/* After a cold start: the logo over the first screen for a moment; it hides the native splash. */}
      <AppSplash ready={state !== "loading" || !!error} />
    </View>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
