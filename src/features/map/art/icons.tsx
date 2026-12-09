import Svg, { Circle, Path, Rect } from "react-native-svg";

import { mapColors } from "@/theme";

// Small hand-drawn map glyphs. Placeholder art: swap any of these for illustrated images with the same props.

/** The player's piece on the active step. */
export function KnightToken({ size = 40, color = mapColors.ink, fill = mapColors.giltLight }: { size?: number; color?: string; fill?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64">
      <Path d="M17 56h30v-5H17z" fill={fill} stroke={color} strokeWidth={2.5} strokeLinejoin="round" />
      <Path
        d="M21 51c0-9 5-13 7-17-4 1-8-1-9-4-1-3 3-8 7-12l1-6 4 4c7 0 14 6 14 17 0 8-2 13-2 18z"
        fill={fill}
        stroke={color}
        strokeWidth={2.5}
        strokeLinejoin="round"
      />
      <Circle cx="29.5" cy="24" r="1.8" fill={color} />
      <Path d="M36 22c3 3 4 8 3 13" stroke={color} strokeWidth={1.6} strokeLinecap="round" fill="none" opacity={0.6} />
    </Svg>
  );
}

export function LockGlyph({ size = 28, color = "#5E574C" }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="5" y="10.5" width="14" height="10" rx="2" fill={mapColors.stoneLight} stroke={color} strokeWidth={1.8} />
      <Path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Circle cx="12" cy="15.5" r="1.4" fill={color} />
    </Svg>
  );
}

/** Award rosette on a completed painting. */
export function Rosette({ size = 40 }: { size?: number }) {
  return (
    <Svg width={size} height={size * 1.3} viewBox="0 0 40 52">
      <Path d="M13 26 7 50l7-4 4 6 4-22z" fill={mapColors.velvet} stroke={mapColors.velvetDark} strokeWidth={1.2} />
      <Path d="M27 26l6 24-7-4-4 6-4-22z" fill={mapColors.velvet} stroke={mapColors.velvetDark} strokeWidth={1.2} />
      <Circle cx="20" cy="18" r="16" fill={mapColors.gilt} stroke={mapColors.giltDark} strokeWidth={1.5} />
      <Circle cx="20" cy="18" r="11.5" fill={mapColors.giltLight} stroke={mapColors.giltDark} strokeWidth={1} />
      <Path d="m20 11 2.1 4.4 4.8.6-3.5 3.3.9 4.7-4.3-2.3-4.3 2.3.9-4.7-3.5-3.3 4.8-.6z" fill={mapColors.giltDark} />
    </Svg>
  );
}

export function CheckGlyph({ size = 22, color = "#FFFFFF" }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m5 12.5 4.2 4.2L19 7" stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function StarGlyph({ size = 22, color = mapColors.giltDark }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z" fill={color} />
    </Svg>
  );
}
