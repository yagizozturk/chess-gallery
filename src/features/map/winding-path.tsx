import { StyleSheet } from "react-native";
import Svg, { Path } from "react-native-svg";

import { mapColors } from "@/theme";

export type Point = { x: number; y: number };

/** Smooth S-curves through points laid out vertically. */
export function curveThrough(points: Point[]): string {
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  let d = `M${first!.x} ${first!.y}`;
  let previous = first!;
  for (const point of rest) {
    const midY = (previous.y + point.y) / 2;
    d += ` C${previous.x} ${midY} ${point.x} ${midY} ${point.x} ${point.y}`;
    previous = point;
  }
  return d;
}

type WindingPathProps = {
  width: number;
  height: number;
  points: Point[];
  /** Points [0..travelledUntil] are drawn as the travelled (gilt) part. */
  travelledUntil?: number;
};

/**
 * The hand-drawn route: a soft shadow line, dotted ink "footsteps", and the travelled part in gilt.
 * Placeholder art: keep the geometry, restyle the strokes (or draw an illustrated path along it).
 */
export function WindingPath({ width, height, points, travelledUntil = -1 }: WindingPathProps) {
  const all = curveThrough(points);
  const travelled = travelledUntil >= 1 ? curveThrough(points.slice(0, travelledUntil + 1)) : "";
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Path d={all} stroke={mapColors.parchmentShade} strokeWidth={22} strokeLinecap="round" fill="none" />
      <Path d={all} stroke={mapColors.ink} strokeWidth={4} strokeLinecap="round" strokeDasharray="1 12" fill="none" opacity={0.7} />
      {travelled ? (
        <Path d={travelled} stroke={mapColors.gilt} strokeWidth={6} strokeLinecap="round" fill="none" opacity={0.9} />
      ) : null}
    </Svg>
  );
}
