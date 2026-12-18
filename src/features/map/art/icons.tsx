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

export function StarGlyph({ size = 22, color = mapColors.giltDark }: { size?: number; color?: string }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 16.9l-5.4 2.9 1.1-6.1-4.5-4.3 6.1-.8z" fill={color} />
    </Svg>
  );
}
