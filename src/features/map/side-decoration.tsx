import { Image } from "expo-image";
import { useIsFocused } from "expo-router";
import LottieView from "lottie-react-native";
import { useEffect, useRef } from "react";
import { View } from "react-native";
import { useReducedMotion } from "react-native-reanimated";

import type { MapDecoration } from "@/features/map/decorations";
import { useLottieSource } from "@/features/offline/lottie-cache";

/** A decoration in a square box (left, top: in its row). Touches go through it. */
export function SideDecoration({ decoration, place }: { decoration: MapDecoration; place: { size: number; left: number; top: number } }) {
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
      ) : (
        <Image source={{ uri: decoration.uri }} contentFit="contain" cachePolicy="disk" style={{ width: size, height: size }} />
      )}
    </View>
  );
}

/** Plays while the map is in front, and not at all with Reduce Motion on. From the device once stored (offline). */
export function LoopingLottie({ uri, width, height }: { uri: string; width: number; height: number }) {
  const ref = useRef<LottieView>(null);
  const source = useLottieSource(uri);
  const still = useReducedMotion();
  const focused = useIsFocused();

  useEffect(() => {
    if (still) return;
    if (focused) ref.current?.resume();
    else ref.current?.pause();
  }, [focused, still]);

  return <LottieView ref={ref} source={source} autoPlay={!still} loop style={{ width, height }} />;
}
