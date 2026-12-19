import { StyleSheet } from "react-native";
import Animated, { css, useReducedMotion } from "react-native-reanimated";

import { pathButtonHeight } from "@/features/map/path-button";

/**
 * Measured on Duolingo's map (sample-animaton/animasyon_1_selected_chapter.mov, 60 fps): the ring around
 * the step to play is the button's face colour, ~1.41× the button wide at its largest and 0.84 of that at
 * its smallest, where it slips behind the button. Its line is a quarter of the button's radius. One beat
 * takes 2 s: it grows fast and settles (~0.9 s), then shrinks slowly and quicker towards the end (~1.1 s);
 * it is most opaque halfway through growing and faintest when smallest.
 */
const RING = { width: 1.41, line: 0.125 };

const pulse = css.keyframes({
  "0%": { transform: [{ scale: 0.84 }], opacity: 0.45, animationTimingFunction: "ease-out" },
  "23%": { transform: [{ scale: 0.97 }], opacity: 1, animationTimingFunction: "ease-out" },
  "46%": { transform: [{ scale: 1 }], opacity: 0.85, animationTimingFunction: "ease-in" },
  "100%": { transform: [{ scale: 0.84 }], opacity: 0.45 },
});

/**
 * The ring that beats around the step to play, behind its button: put it first in a box the button's size.
 * With Reduce Motion it stands still at its largest.
 */
export function StepPulse({ size, color }: { size: number; color: string }) {
  const still = useReducedMotion();
  const diameter = Math.round(size * RING.width);
  const place = {
    left: (size - diameter) / 2,
    // Round the whole coin, its side too, not only its face.
    top: (pathButtonHeight(size) - diameter) / 2,
    width: diameter,
    height: diameter,
    borderRadius: diameter / 2,
    borderWidth: Math.round(size * RING.line),
    borderColor: color,
  };

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.ring, place, still ? styles.still : { animationName: pulse, animationDuration: "2s", animationIterationCount: "infinite" }]}
    />
  );
}

const styles = StyleSheet.create({
  ring: { position: "absolute" },
  still: { opacity: 0.85 },
});
