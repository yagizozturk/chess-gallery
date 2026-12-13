import { useEffect } from "react";
import { Pressable, type PressableProps, StyleSheet, View } from "react-native";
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
import Svg, { Circle, Ellipse, Path, Rect } from "react-native-svg";

import type { SectionTheme } from "@/features/map/section-theme";
import { darkMapColors } from "@/theme";

/** The pedestal: an oval top on a short drum. */
const PEDESTAL = { width: 72, top: 26, side: 12 };
const KNIGHT = { width: 48, height: 64 };
/** How far the knight's base sinks into the pedestal's top. */
const KNIGHT_SINK = 9;
const SPARKS = 18;

/** Room under the pedestal for its shadow. */
const SHADOW = 8;
/** Middle of the pedestal's top: the knight stands on it. */
const CENTER_Y = KNIGHT.height - KNIGHT_SINK;

export const KNIGHT_MARKER = {
  width: SPARKS + PEDESTAL.width + 6,
  height: CENTER_Y + PEDESTAL.top / 2 + PEDESTAL.side + SHADOW,
  /** Middle of the pedestal's top, from the marker's top left: put it where a step's button would be. */
  center: { x: SPARKS + PEDESTAL.width / 2, y: CENTER_Y },
};

type KnightMarkerProps = Omit<PressableProps, "children" | "style"> & { theme: SectionTheme };

/** Where the player is: a white knight on a pedestal in the section's colour. It bobs, unless Reduce Motion is on. */
export function KnightMarker({ theme, ...props }: KnightMarkerProps) {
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

  const lift = useAnimatedStyle(() => ({ transform: [{ translateY: -5 * bob.value }] }));
  const { width, top, side } = PEDESTAL;

  return (
    <Pressable accessibilityRole="button" {...props} style={{ width: KNIGHT_MARKER.width, height: KNIGHT_MARKER.height }}>
      <View pointerEvents="none" style={[styles.pedestal, { left: SPARKS, top: KNIGHT_MARKER.center.y - top / 2 }]}>
        <Svg width={width + 6} height={top + side + SHADOW}>
          <Ellipse cx={width / 2 - 3} cy={top / 2 + side + SHADOW - 2} rx={width / 2} ry={top / 2} fill={darkMapColors.shadow} fillOpacity={0.75} />
          <Rect x={0} y={top / 2} width={width} height={side} fill={theme.accentDark} />
          <Ellipse cx={width / 2} cy={top / 2 + side} rx={width / 2} ry={top / 2} fill={theme.accentDark} />
          <Ellipse cx={width / 2} cy={top / 2} rx={width / 2} ry={top / 2} fill={theme.accent} />
          <Rect x={width * 0.22} y={top / 2 - 3} width={width * 0.56} height={8} rx={4} fill={theme.accentDark} />
        </Svg>
      </View>
      <Animated.View pointerEvents="none" style={[styles.knight, { left: SPARKS + (width - KNIGHT.width) / 2 }, lift]}>
        <KnightGlyph />
      </Animated.View>
      <View pointerEvents="none" style={styles.sparks}>
        <Svg width={SPARKS + 6} height={26}>
          <Path d="M9 3 L15 12" stroke={darkMapColors.spark} strokeWidth={4} strokeLinecap="round" />
          <Path d="M2 15 L11 19" stroke={darkMapColors.spark} strokeWidth={4} strokeLinecap="round" />
        </Svg>
      </View>
    </Pressable>
  );
}

/** A chess knight's head, facing left. */
function KnightGlyph() {
  return (
    <Svg width={KNIGHT.width} height={KNIGHT.height} viewBox="0 0 60 80">
      <Path
        d="M14 80 L16 62 C12 59 6 57 3.5 51 C2 46 4 42 9 40 C14 31 18 23 26 16 L28 3 L35 12 C47 14 55 26 55 42 C55 56 51 68 49 80 Z"
        fill={darkMapColors.knight}
      />
      <Path
        d="M40 14 C50 18 56 30 55 44 C54 58 51 70 49 80 L42 80 C46 65 48 51 46 38 C45 28 42 20 36 14 Z"
        fill={darkMapColors.knightShade}
      />
      <Circle cx={21} cy={30} r={2.6} fill={darkMapColors.knightEye} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  pedestal: { position: "absolute" },
  knight: { position: "absolute", top: 0 },
  sparks: { position: "absolute", left: 0, top: 6 },
});
