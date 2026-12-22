import { Image } from "expo-image";
import * as SplashScreen from "expo-splash-screen";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Animated, { FadeOut } from "react-native-reanimated";

import { StillBackdrop } from "@/features/map/map-backdrop";
import { Lisa } from "@/features/splash/lisa";
import { colors } from "@/theme";

const LOGO = require("../../../assets/splash/logo.png");

/** How long the splash stays at least, from when it appears. */
export const SPLASH_MS = 2000;

/** After Lisa's move the splash stays this long, with the knight on its new square. */
const AFTER_MOVE_MS = 400;

let up = true;
const goneListeners = new Set<() => void>();

/**
 * The splash still covers the first screen (true from a cold start until it leaves). What is under it
 * need not perform: the welcome screen's Lisa does not play the move the splash has just shown.
 */
export function splashIsUp(): boolean {
  return up;
}

/**
 * Calls `listener` once the splash has left (now, if it already has): what should be seen or heard on
 * the first screen waits for it (the map's opening sound). Returns the unsubscribe.
 */
export function whenSplashGone(listener: () => void): () => void {
  if (!up) {
    listener();
    return () => undefined;
  }
  goneListeners.add(listener);
  return () => goneListeners.delete(listener);
}

type AppSplashProps = {
  /** The app knows where to go (or has an error to show): the splash may leave once its time is up. */
  ready: boolean;
};

/**
 * The splash after a cold start: the logo and Lisa on the map's dark wall, over the first screen. Lisa
 * plays her knight and the splash stays until her move is over and the app is ready; then it fades
 * away. With the still Lisa (Reduce Motion, or her file does not play) it stays SPLASH_MS at least.
 * The native splash (a plain colour) hides as soon as this one is on screen. Mounted once with the
 * root, so coming back from the background does not show it again.
 */
export function AppSplash({ ready }: AppSplashProps) {
  const { t } = useTranslation();
  const [timeUp, setTimeUp] = useState(false);
  const shownAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  /** The splash's time is up `ms` from now, and never before SPLASH_MS. */
  const stayFor = useCallback((ms: number) => {
    if (timer.current) clearTimeout(timer.current);
    const least = shownAt.current + SPLASH_MS - Date.now();
    timer.current = setTimeout(() => setTimeUp(true), Math.max(ms, least, 0));
  }, []);

  useEffect(() => {
    shownAt.current = Date.now();
    stayFor(0);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
  }, [stayFor]);

  const gone = ready && timeUp;
  useEffect(() => {
    if (!gone) return;
    up = false;
    const listeners = [...goneListeners];
    goneListeners.clear();
    listeners.forEach((listener) => listener());
  }, [gone]);

  if (gone) return null;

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
        <Lisa style={styles.lisa} moves onMoving={(ms) => stayFor(ms + AFTER_MOVE_MS)} />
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
