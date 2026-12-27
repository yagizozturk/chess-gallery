import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Animated, { Easing, useAnimatedStyle, useReducedMotion, useSharedValue, withTiming } from "react-native-reanimated";

import type { BonusInfo } from "@/api/types";
import { useSpinWheel } from "@/api/bonus";
import { AppText } from "@/components/app-text";
import { BigWheelArt, WheelPointer } from "@/features/bonus/bonus-art";
import { WHEEL_GAMES, wheelStop } from "@/features/bonus/wheel";
import { PuzzleButton } from "@/features/puzzle/puzzle-ui";
import { track } from "@/lib/analytics";
import { colors, puzzleColors, spacing } from "@/theme";

const MAX_WHEEL = 320;
const POINTER = 38;
const TURNS = 5;
const SPIN_MS = 3600;
/** The stopped wheel stays this long before the game's card. */
const REST_MS = 900;

/**
 * The wheel, before its one spin (specs/034-bonus-games). The server draws the game first; then the wheel
 * turns and stops on it (with Reduce Motion on it just stands there). Left mid-spin nothing is lost: the
 * draw is kept, and the bonus opens on its game.
 */
export function WheelView({ placementId, onDone }: { placementId: string; onDone: (info: BonusInfo) => void }) {
  const { t } = useTranslation();
  const { width } = useWindowDimensions();
  const size = Math.min(MAX_WHEEL, width - spacing.xl * 2);
  const reduceMotion = useReducedMotion();
  const spin = useSpinWheel(placementId);
  const angle = useSharedValue(0);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const [spun, setSpun] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const busy = spin.isPending || spun;
  const onSpin = () => {
    if (busy) return;
    spin.mutate(undefined, {
      onSuccess: (info) => {
        setSpun(true);
        if (info.game) track("bonus_spun", { game: info.game.type });
        const slice = info.game ? WHEEL_GAMES.indexOf(info.game.type) : -1;
        const stop = wheelStop(Math.max(0, slice), WHEEL_GAMES.length, TURNS);
        const ms = reduceMotion ? 0 : SPIN_MS;
        angle.set(ms ? withTiming(stop, { duration: ms, easing: Easing.out(Easing.cubic) }) : stop);
        timers.current.push(
          setTimeout(() => void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined), ms),
          setTimeout(() => onDone(info), ms + REST_MS),
        );
      },
    });
  };

  return (
    <View style={styles.root}>
      <Pressable onPress={onSpin} disabled={busy} accessibilityRole="button" accessibilityLabel={t("bonus.spin")} style={{ width: size, height: size }}>
        <Animated.View style={turn}>
          <BigWheelArt size={size} />
        </Animated.View>
        <View pointerEvents="none" style={[styles.pointer, { left: size / 2 - POINTER / 2 }]}>
          <WheelPointer size={POINTER} />
        </View>
      </Pressable>
      <AppText style={styles.hint}>{t("bonus.spinHint")}</AppText>
      {spin.isError ? <AppText style={styles.error}>{t("bonus.loadError")}</AppText> : null}
      <View style={styles.button}>
        <PuzzleButton title={t("bonus.spin")} onPress={onSpin} disabled={spun} loading={spin.isPending} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.xl, padding: spacing.xl },
  pointer: { position: "absolute", top: -POINTER * 0.45 },
  hint: { textAlign: "center", color: colors.textMuted },
  error: { textAlign: "center", color: puzzleColors.wrong },
  button: { alignSelf: "stretch" },
});
