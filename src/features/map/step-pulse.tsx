import { StyleSheet } from "react-native";
import Animated, { css, useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import { pathButtonHeight } from "@/features/map/path-button";

/** The glow's width over the button's: it reaches half a button out all round. */
const REACH = 2;

/** It breathes: swells and brightens, then settles back, once every 2.4 s. */
const breathe = css.keyframes({
  "0%": { transform: [{ scale: 0.9 }], opacity: 0.7, animationTimingFunction: "ease-in-out" },
  "50%": { transform: [{ scale: 1.06 }], opacity: 1, animationTimingFunction: "ease-in-out" },
  "100%": { transform: [{ scale: 0.9 }], opacity: 0.7 },
});

/**
 * The soft golden halo round the step to play: PathButton's `under`, over the button's shadow and behind
 * its coin, centred on the coin with its side. With Reduce Motion it stands still.
 */
export function StepPulse({ size, color }: { size: number; color: string }) {
  const still = useReducedMotion();
  const width = size * REACH;
  const r = width / 2;
  const place = {
    left: size / 2 - r,
    top: pathButtonHeight(size) / 2 - r,
    width,
    height: width,
  };

  return (
    <Animated.View
      pointerEvents="none"
      style={[styles.glow, place, still ? null : { animationName: breathe, animationDuration: "2.4s", animationIterationCount: "infinite" }]}
    >
      <Svg width={width} height={width}>
        <Defs>
          <RadialGradient id="stepGlow" cx="50%" cy="50%" r="50%">
            <Stop offset="0.4" stopColor={color} stopOpacity={0.55} />
            <Stop offset="0.65" stopColor={color} stopOpacity={0.22} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </RadialGradient>
        </Defs>
        <Circle cx={r} cy={r} r={r} fill="url(#stepGlow)" />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: { position: "absolute" },
});
