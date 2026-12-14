import { StyleSheet, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";

import { ClothCover } from "@/features/map/art";
import { colors } from "@/theme";

/**
 * A painting still under its curtain. A stand-in drawn in code (the map's velvet and a gold lock) until
 * the design's curtain picture arrives as assets/gallery/locked-curtain.png.
 */
export function LockedCover({ width, height }: { width: number; height: number }) {
  const lock = Math.round(Math.min(width, height) * 0.42);
  return (
    <View style={{ width, height }}>
      <ClothCover width={width} height={height} />
      <View style={[StyleSheet.absoluteFill, styles.center]}>
        <GoldLock size={lock} />
      </View>
    </View>
  );
}

function GoldLock({ size }: { size: number }) {
  return (
    <Svg width={size} height={size * 1.15} viewBox="0 0 40 46">
      <Path d="M11 20v-6a9 9 0 0 1 18 0v6" stroke={colors.yellowEdge} strokeWidth={5} fill="none" strokeLinecap="round" />
      <Rect x="4" y="19" width="32" height="25" rx="7" fill={colors.yellowEdge} />
      <Rect x="4" y="18" width="32" height="23" rx="7" fill={colors.gold} />
      <Circle cx="20" cy="27.5" r="3.6" fill={colors.onYellow} />
      <Path d="M18.4 29.5h3.2l.9 6h-5z" fill={colors.onYellow} />
    </Svg>
  );
}

const styles = StyleSheet.create({ center: { alignItems: "center", justifyContent: "center" } });
