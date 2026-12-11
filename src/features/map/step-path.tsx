import { memo } from "react";
import { StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import type { SectionTheme } from "@/features/map/section-theme";

type StepPathProps = {
  width: number;
  height: number;
  /** Vertical centre of the node in its row, and the distance to the previous one. */
  centerY: number;
  spacing: number;
  /** Horizontal centres; null at the ends of a section's route. */
  previousX: number | null;
  x: number;
  nextX: number | null;
  /** The route up to this step, and on to the next one, has been travelled. */
  reached: boolean;
  passed: boolean;
  theme: SectionTheme;
};

function curve(x1: number, y1: number, x2: number, y2: number): string {
  const middle = (y1 + y2) / 2;
  return `M${x1} ${y1} C${x1} ${middle} ${x2} ${middle} ${x2} ${y2}`;
}

/**
 * The route through one row. Each row draws the whole curve to both neighbours and its canvas clips it:
 * the neighbour draws the same curve, so the line (and its dots) run on across the row edge.
 */
export const StepPath = memo(function StepPath(props: StepPathProps) {
  const { width, height, centerY, spacing, previousX, x, nextX, reached, passed, theme } = props;
  const segments: { key: string; d: string; travelled: boolean }[] = [];
  if (previousX !== null) {
    segments.push({ key: "in", d: curve(previousX, centerY - spacing, x, centerY), travelled: reached });
  }
  if (nextX !== null) {
    segments.push({ key: "out", d: curve(x, centerY, nextX, centerY + spacing), travelled: passed });
  }
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      {segments.map(({ key, d }) => (
        <Path key={key} d={d} stroke={theme.path} strokeWidth={22} strokeLinecap="round" fill="none" />
      ))}
      {/* Separate keys: a path that only drops strokeDasharray keeps its dots. */}
      {segments.map(({ key, d, travelled }) =>
        travelled ? (
          <Path key={`${key}-solid`} d={d} stroke={theme.accent} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.85} />
        ) : (
          <Path
            key={`${key}-dots`}
            d={d}
            stroke={theme.accentDark}
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray="1 12"
            fill="none"
            opacity={0.55}
          />
        ),
      )}
    </Svg>
  );
});
