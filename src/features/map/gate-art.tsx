import { Image } from "expo-image";
import { View } from "react-native";

import type { SectionGate } from "@/api/types";
import { LoopingLottie } from "@/features/map/side-decoration";

/** A section's gate under its first step, as wide as the screen. Touches go through it. */
export function GateArt({ gate, uri, width, height }: { gate: SectionGate; uri: string; width: number; height: number }) {
  return (
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ width, height }}>
      {gate.kind === "lottie" ? (
        <LoopingLottie uri={uri} width={width} height={height} />
      ) : (
        <Image source={{ uri }} contentFit="contain" cachePolicy="disk" style={{ width, height }} />
      )}
    </View>
  );
}
