import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { StillBackdrop } from "@/features/map/map-backdrop";
import { Lisa } from "@/features/splash/lisa";
import { colors } from "@/theme";

const LOGO = require("../../../assets/splash/logo.png");
const FADE_MS = 350;

let up = true;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The splash still covers the first screen (true from a cold start until it has faded away). What should
 * be seen or heard there waits for it: the map's opening sound, the welcome screen's Lisa playing her
 * knight.
 */
export function useSplashIsUp(): boolean {
  return useSyncExternalStore(subscribe, () => up);
}

type AppSplashProps = {
  /** The app knows where to go (or has an error to show): the splash leaves. */
  ready: boolean;
};

/**
 * The splash after a cold start: the logo and Lisa on the map's dark wall, over the first screen. It fades
 * away as soon as the app is ready, however soon that is. The native splash (a plain colour) hides when this
 * one is on screen. Mounted once with the root, so coming back from the background does not show it again.
 */
export function AppSplash({ ready }: AppSplashProps) {
  const { t } = useTranslation();

  useEffect(() => {
    if (!ready || !up) return;
    // Ready at the first render: this splash was never drawn and the native one is still there.
    SplashScreen.hide();
    const timeout = setTimeout(() => {
      up = false;
      listeners.forEach((listener) => listener());
    }, FADE_MS);
    return () => clearTimeout(timeout);
  }, [ready]);

  if (ready) return null;

  return (
    <Animated.View
      exiting={FadeOut.duration(FADE_MS)}
      style={styles.root}
      onLayout={() => SplashScreen.hide()}
      accessible
      accessibilityLabel={t("onboarding.welcome.title")}
    >
      <StillBackdrop />
      <View style={styles.content}>
        <Image source={LOGO} style={styles.logo} contentFit="contain" />
        <Lisa style={styles.lisa} moves={false} />
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, zIndex: 10, backgroundColor: colors.background },
  // As on the welcome screen (app/onboarding/index.tsx), without the tagline and the button.
  content: { flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, gap: 8 },
  logo: { width: "86%", maxHeight: 190, aspectRatio: 750 / 375, flexShrink: 1 },
  lisa: { width: "100%", aspectRatio: 750 / 805, flexShrink: 1 },
});
