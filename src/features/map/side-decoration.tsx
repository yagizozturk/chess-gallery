import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import LottieView, { type AnimationObject } from "lottie-react-native";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { MapDecoration } from "@/features/map/decorations";
import type { SidePlace } from "@/features/map/map-rows";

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
        <Lottie source={decoration.source} size={size} />
      ) : decoration.type === "image" ? (
        <Image source={decoration.source} contentFit="contain" style={{ width: size, height: size }} />
      ) : (
        <decoration.component size={size} />
      )}
    </View>
  );
}

/** Plays while the map is in front, and not at all with Reduce Motion on. */
function Lottie({ source, size }: { source: AnimationObject; size: number }) {
  const ref = useRef<LottieView>(null);
  const still = useReducedMotion();
  const focused = useIsFocused();

  useEffect(() => {
    if (still) return;
    if (focused) ref.current?.resume();
    else ref.current?.pause();
  }, [focused, still]);

  return <LottieView ref={ref} source={source} autoPlay={!still} loop style={{ width: size, height: size }} />;
}
