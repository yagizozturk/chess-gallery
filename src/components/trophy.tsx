import LottieView from "lottie-react-native";
import type { ComponentProps } from "react";
import Animated, { useReducedMotion } from "react-native-reanimated";

// The trophy turning (assets/animation/animation-trophy.json): on the result screen when a solve opened
// no tile (a replay), and in the guess popup when the painting is named.

const TROPHY = require("../../assets/animation/animation-trophy.json");

/**
 * The trophy and its rays take this share of the Lottie's square canvas; the rest is empty. The layout
 * box is only that big and the animation is drawn over it, centred, so the emptiness pushes nothing away.
 */
export const TROPHY_ART = 0.7;

/** The room the trophy takes in the layout: its drawing, not the Lottie's whole canvas. */
export const trophyBox = (size: number) => Math.round(size * TROPHY_ART);

type TrophyProps = {
  /** The side of the Lottie's canvas; the layout box is trophyBox(size). */
  size: number;
  entering?: ComponentProps<typeof Animated.View>["entering"];
};

/** The trophy turning, in a loop. Still, on its last frame, with Reduce Motion. */
export function Trophy({ size, entering }: TrophyProps) {
  const still = useReducedMotion();
  const box = trophyBox(size);
  const overhang = -(size - box) / 2;
  return (
    <Animated.View
      entering={entering}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: box, height: box }}
    >
      <LottieView
        source={TROPHY}
        autoPlay={!still}
        loop
        progress={still ? 1 : undefined}
        style={{ position: "absolute", left: overhang, top: overhang, width: size, height: size }}
      />
    </Animated.View>
  );
}
