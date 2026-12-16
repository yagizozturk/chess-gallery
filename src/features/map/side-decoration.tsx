import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import LottieView from "lottie-react-native";
import { useEffect, useId, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";

import type { MapDecoration } from "@/features/map/decorations";
import type { SidePlace } from "@/features/map/map-rows";
import { darkMapColors } from "@/theme";

/** A decoration in the hollow of a bend. Touches go through it. */
export function SideDecoration({ decoration, place }: { decoration: MapDecoration; place: SidePlace }) {
  const { size, left, top } = place;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ position: "absolute", left, top, width: size, height: size }}
    >
      {decoration.type === "lottie" ? (
        <LoopingLottie uri={decoration.uri} width={size} height={size} />
      ) : decoration.type === "asset" ? (
        <>
          <ClearWall size={size} />
          <Image source={decoration.source} contentFit="contain" style={{ width: size, height: size }} />
        </>
      ) : (
        <Image source={{ uri: decoration.uri }} contentFit="contain" cachePolicy="disk" style={{ width: size, height: size }} />
      )}
    </View>
  );
}

/**
 * The wall's own colour behind a figure, so the bricks of the backdrop (which knows nothing of the rows)
 * do not show through it: solid in the middle, fading out towards the edge of its box, so a brick it
 * meets is not cut off sharply.
 */
function ClearWall({ size }: { size: number }) {
  // useId gives ":r0:"; an SVG url(#…) wants plain letters.
  const id = `wall${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const r = size / 2;
  return (
    <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id={id} cx={r} cy={r} r={r} gradientUnits="userSpaceOnUse">
          <Stop offset="0" stopColor={darkMapColors.background} stopOpacity={1} />
          <Stop offset="0.72" stopColor={darkMapColors.background} stopOpacity={1} />
          <Stop offset="1" stopColor={darkMapColors.background} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={r} cy={r} r={r} fill={`url(#${id})`} />
    </Svg>
  );
}

/** Plays while the map is in front, and not at all with Reduce Motion on. */
export function LoopingLottie({ uri, width, height }: { uri: string; width: number; height: number }) {
  const ref = useRef<LottieView>(null);
  const still = useReducedMotion();
  const focused = useIsFocused();

  useEffect(() => {
    if (still) return;
    if (focused) ref.current?.resume();
    else ref.current?.pause();
  }, [focused, still]);

  return <LottieView ref={ref} source={{ uri }} autoPlay={!still} loop style={{ width, height }} />;
}
