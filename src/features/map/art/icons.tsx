import Svg, { Circle, Path, Rect } from "react-native-svg";

import { mapColors } from "@/theme";

// Small hand-drawn map glyphs.

export function LockGlyph({ size = 28, color = "#5E574C" }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Rect x="5" y="10.5" width="14" height="10" rx="2" fill={mapColors.stoneLight} stroke={color} strokeWidth={1.8} />
      <Path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke={color} strokeWidth={1.8} fill="none" strokeLinecap="round" />
      <Circle cx="12" cy="15.5" r="1.4" fill={color} />
    </Svg>
  );
}

/** Award rosette of a solved puzzle or a guessed painting. */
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

export function StarGlyph({ size = 22, color = mapColors.giltDark }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z" fill={color} />
    </Svg>
  );
}
