import type { LucideIcon } from "lucide-react-native";
import { useId } from "react";
import { Pressable, type PressableProps, StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import Svg, { ClipPath, Defs, Ellipse, G, Rect } from "react-native-svg";

/**
 * Everything is drawn in proportion to the button's width: the height of the face, the thickness under
 * it, and how far the face sinks under a finger. Whole points: a canvas of 60.5 cuts the oval's bottom flat.
 */
function measure(size: number) {
  return { faceHeight: Math.round(size * 0.84), depth: Math.round(size * 0.12), sink: size * 0.1 };
}

/** Full height of a button of this width. */
export function pathButtonHeight(size: number): number {
  const { faceHeight, depth } = measure(size);
  return faceHeight + depth;
}

export type PathButtonColors = { top: string; base: string; icon: string };

type PathButtonProps = Omit<PressableProps, "children" | "style"> & {
  icon: LucideIcon;
  colors: PathButtonColors;
  size: number;
  /** Fill the icon's shape instead of only its outline. */
  filledIcon?: boolean;
  /** The band of light across the face. */
  gloss?: boolean;
};

/** A thick oval button whose face sinks when pressed. */
export function PathButton({ icon: Icon, colors, size, filledIcon = false, gloss = true, ...props }: PathButtonProps) {
  const pressed = useSharedValue(0);
  const clipId = `path-button-${useId().replace(/[^a-zA-Z0-9]/g, "")}`;

  const { faceHeight, depth, sink } = measure(size);
  const rx = size / 2;
  const ry = faceHeight / 2;

  const face = useAnimatedStyle(() => ({ transform: [{ translateY: pressed.value * sink }] }));

  return (
    <Pressable
      accessibilityRole="button"
      {...props}
      onPressIn={() => (pressed.value = withTiming(1, { duration: 80 }))}
      onPressOut={() => (pressed.value = withTiming(0, { duration: 80 }))}
      style={{ width: size, height: faceHeight + depth }}
    >
      <Svg width={size} height={faceHeight + depth} style={styles.layer}>
        <Rect x={0} y={ry} width={size} height={depth} fill={colors.base} />
        <Ellipse cx={rx} cy={ry + depth} rx={rx} ry={ry} fill={colors.base} />
      </Svg>
      <Animated.View style={[styles.face, { width: size, height: faceHeight }, face]}>
        <Svg width={size} height={faceHeight} style={styles.layer}>
          <Defs>
            <ClipPath id={clipId}>
              <Ellipse cx={rx} cy={ry} rx={rx} ry={ry} />
            </ClipPath>
          </Defs>
          <Ellipse cx={rx} cy={ry} rx={rx} ry={ry} fill={colors.top} />
          {gloss ? (
            <G clipPath={`url(#${clipId})`}>
              <Rect
                x={size * 0.35}
                y={-faceHeight * 0.35}
                width={size * 0.3}
                height={faceHeight * 1.7}
                rx={size * 0.15}
                fill="#FFFFFF"
                fillOpacity={0.2}
                transform={`rotate(45 ${rx} ${ry})`}
              />
            </G>
          ) : null}
        </Svg>
        <Icon size={size * 0.4} strokeWidth={3} color={colors.icon} fill={filledIcon ? colors.icon : "none"} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute" },
  face: { position: "absolute", top: 0, alignItems: "center", justifyContent: "center" },
});
