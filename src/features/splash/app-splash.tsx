import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { StillBackdrop } from "@/features/map/map-backdrop";
import { colors } from "@/theme";

const LOGO = require("../../../assets/splash/logo.png");
const LISA = require("../../../assets/splash/lisa.png");

/** How long the splash stays at least, from when it appears. */
export const SPLASH_MS = 2000;

type AppSplashProps = {
  /** The app knows where to go (or has an error to show): the splash may leave once its time is up. */
  ready: boolean;
};

/**
 * The splash after a cold start: the logo and Lisa on the map's dark wall, over the first screen, for
 * SPLASH_MS at least and until the app is ready; then it fades away. The native splash (a plain colour)
 * hides as soon as this one is on screen. Mounted once with the root, so coming back from the
 * background does not show it again.
 */
export function AppSplash({ ready }: AppSplashProps) {
  const { t } = useTranslation();
  const [timeUp, setTimeUp] = useState(false);

  useEffect(() => {
    const timeout = setTimeout(() => setTimeUp(true), SPLASH_MS);
    return () => clearTimeout(timeout);
  }, []);

  if (ready && timeUp) return null;

  return (
    <Animated.View
      exiting={FadeOut.duration(350)}
      style={styles.root}
      onLayout={() => SplashScreen.hide()}
      accessible
      accessibilityLabel={t("onboarding.welcome.title")}
    >
      <StillBackdrop />
      <View style={styles.content}>
        <Image source={LOGO} style={styles.logo} contentFit="contain" />
        <Image source={LISA} style={styles.lisa} contentFit="contain" />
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
