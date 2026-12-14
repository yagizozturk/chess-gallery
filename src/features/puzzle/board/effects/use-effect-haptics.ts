import * as Haptics from "expo-haptics";
import { useEffect } from "react";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { type HapticKind, hapticsFor } from "@/features/puzzle/board/effects/haptics";
import { useMoments, useTimers } from "@/features/puzzle/board/effects/layout";

// Plays the effects' haptics (haptics.ts picks them) when their effects start: the same delay as the
// animation, on the JS thread (specs/019-board-effects, FR-017). No stream, no haptics: with the effects
// off the board's own feedback plays them as before.

const PLAY: Record<HapticKind, () => Promise<void>> = {
  selection: () => Haptics.selectionAsync(),
  light: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light),
  medium: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium),
  rigid: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid),
  heavy: () => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy),
  error: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error),
  success: () => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success),
};

export function useEffectHaptics(events: BoardEvents | null) {
  const timers = useTimers();

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      return;
    }
    for (const { at, kind } of hapticsFor(moment)) {
      timers.later(at, () => {
        PLAY[kind]().catch(() => undefined);
      });
    }
  });

  useEffect(() => {
    if (!events) timers.clear();
  }, [events, timers]);
}
