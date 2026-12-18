import { Image } from "expo-image";
import { useEffect } from "react";
import { Pressable, type PressableProps, StyleSheet } from "react-native";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from "react-native-reanimated";

import { STEP_SIZE } from "@/features/map/map-rows";
import { withButtonSound } from "@/features/sound/button-sound";

const SOURCE = require("../../../assets/map/active-step.png");

/**
 * Measured on assets/map/active-step.png (750×781 px): the drawn part (sparks, knight, pedestal) and the
 * middle of the pedestal's top, where the knight stands. Replace the file and these change with it.
 */
const ART = {
  width: 750,
  height: 781,
  content: { left: 115, top: 136, right: 568, bottom: 670 },
  pedestal: { left: 212, right: 568, centerX: 390, topY: 535 },
};
/** On the map the pedestal is as wide as a step's button. */
const PEDESTAL_WIDTH = STEP_SIZE;
const SCALE = PEDESTAL_WIDTH / (ART.pedestal.right - ART.pedestal.left);

export const KNIGHT_MARKER = {
  width: Math.round((ART.content.right - ART.content.left) * SCALE),
  height: Math.round((ART.content.bottom - ART.content.top) * SCALE),
  /** Middle of the pedestal's top, from the marker's top left: put it where a step's button would be. */
  center: { x: (ART.pedestal.centerX - ART.content.left) * SCALE, y: (ART.pedestal.topY - ART.content.top) * SCALE },
};

type KnightMarkerProps = Omit<PressableProps, "children" | "style">;

/** Where the player is: the knight on its pedestal. It bobs a little, unless Reduce Motion is on. */
export function KnightMarker({ onPress, ...props }: KnightMarkerProps) {
  const still = useReducedMotion();
  const bob = useSharedValue(0);

  useEffect(() => {
    if (still) return;
    bob.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 700, easing: Easing.out(Easing.quad) }),
        withTiming(0, { duration: 700, easing: Easing.in(Easing.quad) }),
      ),
      -1,
    );
    return () => cancelAnimation(bob);
  }, [bob, still]);

  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -3 * bob.value }] }));

  return (
    <Pressable accessibilityRole="button" {...props} onPress={withButtonSound(onPress)} style={{ width: KNIGHT_MARKER.width, height: KNIGHT_MARKER.height }}>
      <Animated.View pointerEvents="none" style={[styles.fill, lift]}>
        <Image
          source={SOURCE}
          contentFit="fill"
          style={{
            position: "absolute",
            left: -ART.content.left * SCALE,
            top: -ART.content.top * SCALE,
            width: ART.width * SCALE,
            height: ART.height * SCALE,
          }}
        />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0 },
});
