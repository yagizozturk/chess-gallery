import { useCallback } from "react";
import { Easing, type SharedValue, useAnimatedReaction, useSharedValue, withTiming } from "react-native-reanimated";

import { type CardScroll, COLLAPSE_MS, EXPAND_MS, letGo, WIDE } from "@/features/map/card-rules";

const EASING = Easing.bezier(0.3, 0, 0.1, 1);

export type CardCollapse = {
  /** Whether the card is small, and the player's scroll it follows (UI thread). */
  scroll: SharedValue<CardScroll>;
  /** 0: the wide card, 1: the small one; everything on the card moves by it. */
  progress: SharedValue<number>;
  /** The wide card, until the player's next drag. */
  expand: () => void;
  /** The app moves the list from here: the card stays as it is. */
  release: () => void;
};

/** The section card's size (card-rules.ts), moved on the UI thread; at once with Reduce Motion on (Reanimated's default). */
export function useCardCollapse(): CardCollapse {
  const scroll = useSharedValue<CardScroll>(WIDE);
  const progress = useSharedValue(0);

  useAnimatedReaction(
    () => scroll.value.compact,
    (compact, before) => {
      if (before === null || compact === before) return;
      progress.value = withTiming(compact ? 1 : 0, { duration: compact ? COLLAPSE_MS : EXPAND_MS, easing: EASING });
    },
  );

  const expand = useCallback(() => {
    scroll.value = WIDE;
  }, [scroll]);
  const release = useCallback(() => {
    scroll.modify((card) => {
      "worklet";
      return letGo(card) as typeof card;
    });
  }, [scroll]);

  return { scroll, progress, expand, release };
}
