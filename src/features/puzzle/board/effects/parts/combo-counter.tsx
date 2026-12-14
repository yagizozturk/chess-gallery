import { memo, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { comboShown } from "@/features/puzzle/board/effects/combo";
import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { clamp01, useMoments, useTimers } from "@/features/puzzle/board/effects/layout";
import { replay, to } from "@/features/puzzle/board/effects/motion";
import { EffectText } from "@/features/puzzle/board/effects/parts/effect-text";
import { puzzleColors } from "@/theme";

// =================================================================================================
// "COMBO x3" over the board (specs/019-board-effects, FR-008): shows from the second right move in a
// row, pulses on each one, goes on a wrong move or when the puzzle starts over. It changes when the
// piece lands, with the "x3" over the piece. On screen only: nothing it counts is saved.
// =================================================================================================

const PULSE_MS = 420;
/** The pill's height; the stage lifts it this much over the board's frame. */
export const COMBO_HEIGHT = 30;

export const ComboCounter = memo(function ComboCounter({ events }: { events: BoardEvents | null }) {
  const { t } = useTranslation();
  const [combo, setCombo] = useState(0);
  const timers = useTimers();
  const shown = useSharedValue(0);
  const pulse = useSharedValue(1);
  // The last count shown stays on the pill while it fades away.
  const lastShown = useRef(0);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      setCombo(0);
      return;
    }
    const correct = eventOf(moment, "correct");
    const wrong = eventOf(moment, "wrong");
    if (correct) timers.later(correct.at, () => setCombo(correct.combo));
    else if (wrong) timers.later(wrong.at, () => setCombo(0));
  });

  // The effects turned off: no counter.
  useEffect(() => {
    if (!events) setCombo(0);
  }, [events]);

  const visible = comboShown(combo);
  if (visible) lastShown.current = combo;

  useEffect(() => {
    shown.set(to(visible ? 1 : 0, visible ? 160 : 260));
    if (visible) pulse.set(replay(0, PULSE_MS));
  }, [combo, visible, shown, pulse]);

  const style = useAnimatedStyle(() => {
    const p = pulse.get();
    // A quick swell and back on each new count.
    const swell = p < 0.3 ? p / 0.3 : 1 - clamp01((p - 0.3) / 0.7);
    const s = shown.get();
    return {
      opacity: s,
      transform: [{ scale: (0.6 + 0.4 * s) * (1 + 0.28 * swell) }, { rotate: `${-6 * swell}deg` }],
    };
  });

  if (lastShown.current === 0) return null;
  return (
    <Animated.View style={[styles.pill, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <EffectText text={t("puzzle.effects.combo", { count: lastShown.current })} size={19} color={puzzleColors.comboText} edge={null} />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  pill: {
    height: COMBO_HEIGHT,
    minWidth: 96,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: COMBO_HEIGHT / 2,
    backgroundColor: puzzleColors.combo,
    borderBottomWidth: 3,
    borderBottomColor: puzzleColors.comboEdge,
  },
});
