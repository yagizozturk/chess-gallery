import Svg, { Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";

import { colors, mapColors } from "@/theme";

type ClothCoverProps = { width: number; height: number; /** Keeps the gradient ids of tiles apart. */ seed?: number };

/** Below this width a tile is too small for its gold tiebacks: they would only read as specks. */
const MIN_TIEBACK_WIDTH = 30;
const BACK_PLEATS = 6;
/** Folds in each drape: where they leave the rail, bend and end at the tieback. */
const FOLDS = [
  [16, 12, 4],
  [30, 22, 6],
  [44, 30, 7],
] as const;

/**
 * A theatre curtain over a closed tile, after the locked painting (assets/map/locked-frame.png): pleats
 * behind, two drapes swept from the rail to gold tiebacks at the sides. Drawn in a 100 × 100 box.
 */
export function ClothCover({ width, height, seed = 0 }: ClothCoverProps) {
  const id = `curtain-${seed}`;
  const pleat = 100 / BACK_PLEATS;
  return (
    <Svg width={width} height={height} viewBox="0 0 100 100" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`${id}-back`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={mapColors.curtainDark} />
          <Stop offset="0.5" stopColor={mapColors.curtainBackLight} />
          <Stop offset="1" stopColor={mapColors.curtainDark} />
        </LinearGradient>
        <LinearGradient id={`${id}-left`} x1="0" y1="0" x2="1" y2="0.6">
          <Stop offset="0" stopColor={mapColors.curtainLight} />
          <Stop offset="0.6" stopColor={mapColors.curtain} />
          <Stop offset="1" stopColor={mapColors.curtainDark} />
        </LinearGradient>
        <LinearGradient id={`${id}-right`} x1="1" y1="0" x2="0" y2="0.6">
          <Stop offset="0" stopColor={mapColors.curtainLight} />
          <Stop offset="0.6" stopColor={mapColors.curtain} />
          <Stop offset="1" stopColor={mapColors.curtainDark} />
        </LinearGradient>
        <LinearGradient id={`${id}-shade`} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={mapColors.curtainShadow} stopOpacity={0.5} />
          <Stop offset="0.18" stopColor={mapColors.curtainShadow} stopOpacity={0} />
          <Stop offset="0.8" stopColor={mapColors.curtainShadow} stopOpacity={0} />
          <Stop offset="1" stopColor={mapColors.curtainShadow} stopOpacity={0.35} />
        </LinearGradient>
      </Defs>

      <Rect x={0} y={0} width={100} height={100} fill={mapColors.curtainBack} />
      {Array.from({ length: BACK_PLEATS }, (_, i) => (
        <Rect key={i} x={i * pleat} y={0} width={pleat + 0.3} height={100} fill={`url(#${id}-back)`} />
      ))}

      {/* The drapes, gathered at 62% of the height; under the tiebacks the cloth falls straight. */}
      <Path d="M0 0H58C54 28 34 52 8 62L0 64Z" fill={`url(#${id}-left)`} />
      <Path d="M100 0H42C46 28 66 52 92 62L100 64Z" fill={`url(#${id}-right)`} />
      {FOLDS.map(([top, mid, end]) => (
        <Path
          key={top}
          d={`M${top} 0C${top} 24 ${mid} 46 ${end} 60M${100 - top} 0C${100 - top} 24 ${100 - mid} 46 ${100 - end} 60`}
          stroke={mapColors.curtainDark}
          strokeWidth={2.4}
          strokeOpacity={0.45}
          fill="none"
        />
      ))}
      <Path d="M0 64L8 62C9 76 8 90 6 100H0ZM100 64L92 62C91 76 92 90 94 100H100Z" fill={mapColors.curtain} />

      <Rect x={0} y={0} width={100} height={100} fill={`url(#${id}-shade)`} />
      {width >= MIN_TIEBACK_WIDTH ? (
        <>
          <Rect x={2} y={57} width={11} height={7} rx={3.5} fill={colors.gold} stroke={colors.yellowEdge} strokeWidth={1.2} />
          <Rect x={87} y={57} width={11} height={7} rx={3.5} fill={colors.gold} stroke={colors.yellowEdge} strokeWidth={1.2} />
        </>
      ) : null}
      <Rect x={0.6} y={0.6} width={98.8} height={98.8} fill="none" stroke={mapColors.curtainShadow} strokeWidth={1.2} strokeOpacity={0.7} />
    </Svg>
  );
}
