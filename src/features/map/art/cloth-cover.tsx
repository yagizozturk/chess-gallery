import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { mapColors } from "@/theme";

type ClothCoverProps = { width: number; height: number; /** Varies the folds per tile. */ seed?: number };

/**
 * Velvet cloth draped over a closed tile.
 * Placeholder art: replace with a cloth texture image; keep the same props.
 */
export function ClothCover({ width, height, seed = 0 }: ClothCoverProps) {
  const flip = seed % 2 === 0;
  const id = `velvet-${seed}`;
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={id} x1={flip ? "0" : "1"} y1="0" x2={flip ? "1" : "0"} y2="1">
          <Stop offset="0" stopColor={mapColors.velvetLight} />
          <Stop offset="0.55" stopColor={mapColors.velvet} />
          <Stop offset="1" stopColor={mapColors.velvetDark} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100" height="100" fill={`url(#${id})`} />
      {/* soft folds */}
      <Path d={flip ? "M18 0 Q30 50 22 100" : "M80 0 Q68 50 78 100"} stroke={mapColors.velvetDark} strokeWidth={5} opacity={0.35} fill="none" />
      <Path d={flip ? "M55 0 Q66 48 58 100" : "M45 0 Q34 52 42 100"} stroke={mapColors.velvetLight} strokeWidth={3} opacity={0.35} fill="none" />
      <Rect x="0.75" y="0.75" width="98.5" height="98.5" fill="none" stroke={mapColors.velvetDark} strokeWidth={1.5} opacity={0.6} />
    </Svg>
  );
}
