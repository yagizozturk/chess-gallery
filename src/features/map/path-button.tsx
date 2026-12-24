import type { LucideIcon } from "lucide-react-native";
import { type ReactNode, useId } from "react";
import { Pressable, type PressableProps, StyleSheet, View } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { Circle, Defs, Ellipse, RadialGradient, Rect, Stop } from "react-native-svg";

import { withButtonSound } from "@/features/sound/button-sound";
import { darkMapColors } from "@/theme";

/**
 * A thick round button, like a coin lying on the wall: a round face, its side showing below it, and a
 * shadow falling down and to the left. Everything is in proportion to the button's width.
 */
function measure(size: number) {
  return { depth: Math.round(size * 0.12), sink: size * 0.1, shadowX: -size * 0.05, shadowY: size * 0.08 };
}

/** Full height of a button of this width, its shadow left out. */
export function pathButtonHeight(size: number): number {
  return size + measure(size).depth;
}

/**
 * top: the face; base: the side; icon: the icon. With light, the face glows from a bright middle out to
 * top, inside a rim of its own colour (the gold step to play).
 */
export type PathButtonColors = { top: string; base: string; icon: string; light?: string; rim?: string };

type PathButtonProps = Omit<PressableProps, "children" | "style"> & {
  icon: LucideIcon;
  colors: PathButtonColors;
  size: number;
  /** Drawn over the shadow and under the coin, in the button's box: the ring round the step to play. */
  under?: ReactNode;
  /** A solid icon (the play triangle) in place of a line drawing. */
  iconFilled?: boolean;
  /** A line drawing's stroke, in place of the usual 3.2 (the solved step's bolder tick). */
  iconStroke?: number;
};

/** A round coin of a button whose face sinks when pressed. */
export function PathButton({ icon: Icon, colors, size, under, iconFilled, iconStroke = 3.2, onPress, ...props }: PathButtonProps) {
  const pressed = useSharedValue(0);
  const gradientId = `face${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const { depth, sink, shadowX, shadowY } = measure(size);
  const r = size / 2;
  const height = size + depth;

  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * sink }] }));

  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPress={withButtonSound(onPress)}
      onPressIn={() => (pressed.value = withTiming(1, { duration: 80 }))}
      onPressOut={() => (pressed.value = withTiming(0, { duration: 80 }))}
      style={{ width: size, height }}
    >
      <View pointerEvents="none" style={[styles.layer, { left: shadowX, top: shadowY }]}>
        <Svg width={size} height={height}>
          <Ellipse cx={r} cy={r + depth} rx={r} ry={r} fill={darkMapColors.shadow} fillOpacity={0.55} />
        </Svg>
      </View>
      {under}
      <Svg width={size} height={height} style={styles.layer}>
        <Rect x={0} y={r} width={size} height={depth} fill={colors.base} />
        <Circle cx={r} cy={r + depth} r={r} fill={colors.base} />
      </Svg>
      <Animated.View style={[styles.face, { width: size, height: size }, face]}>
        <Svg width={size} height={size} style={styles.layer}>
          {colors.light ? (
            <>
              <Defs>
                <RadialGradient id={gradientId} cx="50%" cy="38%" r="60%">
                  <Stop offset="0" stopColor={colors.light} />
                  <Stop offset="1" stopColor={colors.top} />
                </RadialGradient>
              </Defs>
              <Circle cx={r} cy={r} r={r} fill={colors.rim ?? colors.top} />
              <Circle cx={r} cy={r} r={r * 0.86} fill={`url(#${gradientId})`} />
            </>
          ) : (
            <Circle cx={r} cy={r} r={r} fill={colors.top} />
          )}
        </Svg>
        {iconFilled ? (
          // A triangle's weight sits left of its box: nudged right to look centred.
          <Icon size={size * 0.47} strokeWidth={2.5} strokeLinejoin="round" color={colors.icon} fill={colors.icon} style={{ marginLeft: size * 0.06 }} />
        ) : (
          <Icon size={size * 0.5} strokeWidth={iconStroke} color={colors.icon} />
        )}
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute" },
  face: { position: "absolute", top: 0, alignItems: "center", justifyContent: "center" },
});
