import type { ReactNode } from "react";
import { Pressable, type PressableProps, StyleSheet, View, type ViewStyle } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";

import { playColors } from "@/theme";

type ChunkyProps = Omit<PressableProps, "children" | "style"> & {
  children: ReactNode;
  /** Face colour. */
  color: string;
  /** How far the face stands above its shadow. */
  depth?: number;
  /** The shadow under the face: a dark tint by default. */
  edgeColor?: string;
  radius?: number;
  /** Layout of the face (padding, height, row…). */
  faceStyle?: ViewStyle;
  style?: ViewStyle;
};

/**
 * A flat colour face on a hard drop shadow; under a finger it sinks onto the shadow. The base of every
 * button on the onboarding screens, and of the puzzle screen's buttons.
 */
export function Chunky({ children, color, depth = 6, edgeColor = playColors.shadow, radius = 18, faceStyle, style, disabled, ...props }: ChunkyProps) {
  const pressed = useSharedValue(0);
  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * depth * 0.75 }] }));

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      {...props}
      onPressIn={(event) => {
        pressed.value = withTiming(1, { duration: 70 });
        props.onPressIn?.(event);
      }}
      onPressOut={(event) => {
        pressed.value = withTiming(0, { duration: 110 });
        props.onPressOut?.(event);
      }}
      style={[{ paddingBottom: depth }, style]}
    >
      <View style={[styles.shadow, { top: depth, borderRadius: radius, backgroundColor: edgeColor }]} />
      <Animated.View style={[{ backgroundColor: color, borderRadius: radius }, faceStyle, face]}>{children}</Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shadow: { ...StyleSheet.absoluteFill },
});
