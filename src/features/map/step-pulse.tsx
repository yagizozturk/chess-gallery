import { StyleSheet } from "react-native";
import Animated, { css, useReducedMotion } from "react-native-reanimated";

import { pathButtonHeight } from "@/features/map/path-button";

/**
 * Measured on Duolingo's map (sample-animaton/animasyon_1_selected_chapter.mov, 60 fps): the ring around
 * the step to play is the button's face colour and its line is a quarter of the button's radius. At its
 * largest it stands 0.41 of the radius off the button, a gap between them; at its smallest its inner edge
 * meets the button, so the whole line still shows all round. One beat takes 2 s: it grows fast and settles
 * (~0.9 s), then shrinks slowly and quicker towards the end (~1.1 s); it is most opaque halfway through
 * growing and faintest when smallest.
 *
 * Duolingo's button is flatter than it is wide, so a round ring clears it evenly. Ours is taller (its side
 * shows below the face): the ring takes the coin's own outline, a circle stretched by the side's depth, or
 * its top and bottom would slip under the button when it shrinks.
 */
const RING = { reach: 0.205, line: 0.125 };
/** Smallest over largest: the ring's outer edge one line off the button. */
const SMALL = 0.875;

const pulse = css.keyframes({
  "0%": { transform: [{ scale: SMALL }], opacity: 0.45, animationTimingFunction: "ease-out" },
  "23%": { transform: [{ scale: 0.975 }], opacity: 1, animationTimingFunction: "ease-out" },
  "46%": { transform: [{ scale: 1 }], opacity: 0.85, animationTimingFunction: "ease-in" },
  "100%": { transform: [{ scale: SMALL }], opacity: 0.45 },
});

/**
 * The ring that beats around the step to play: PathButton's `under`, over the button's shadow and behind
 * its coin. With Reduce Motion it stands still at its largest.
 */
export function StepPulse({ size, color }: { size: number; color: string }) {
  const still = useReducedMotion();
  const reach = Math.round(size * RING.reach);
  const width = size + 2 * reach;
  const place = {
    left: -reach,
    top: -reach,
    width,
    height: pathButtonHeight(size) + 2 * reach,
    borderRadius: width / 2,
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
