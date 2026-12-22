import { useId } from "react";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";

import { paintingScreenColors as c } from "@/theme";

// The painting screens' museum pieces (specs/032-painting-screens), drawn as in assets/painting/*.svg:
// same paths and gradients, colours from theme.ts. Each takes a width; its height follows its own shape.

/** A gradient id unique to this drawing (several of one kind can be on screen). */
function useGradientId(name: string): string {
  return `${name}${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
}

/** The gold metal's gradient, top to bottom (a list: a gradient takes its stops as children). */
function goldStops() {
  return [0, 0.28, 0.8, 1].map((offset, index) => <Stop key={offset} offset={offset} stopColor={c.gold[index]} />);
}

/** spotlight.svg: a warm light falling from above, 420 × 164. */
export const SPOTLIGHT_ASPECT = 164 / 420;
export function Spotlight({ width }: { width: number }) {
  const id = useGradientId("beam");
  return (
    <Svg width={width} height={width * SPOTLIGHT_ASPECT} viewBox="0 0 420 164">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="0%" r="50%">
          <Stop offset="0" stopColor={c.spotlight[0]} stopOpacity={1} />
          <Stop offset="0.12" stopColor={c.spotlight[1]} stopOpacity={0.94} />
          <Stop offset="0.33" stopColor={c.spotlight[2]} stopOpacity={0.64} />
          <Stop offset="0.68" stopColor={c.spotlight[3]} stopOpacity={0.22} />
          <Stop offset="1" stopColor={c.spotlight[4]} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Path d="M0 140Q140 1 210 1T420 140V164H0Z" fill={`url(#${id})`} />
    </Svg>
  );
}

/** violet-halo.svg: a soft violet glow, round. */
export function VioletHalo({ size }: { size: number }) {
  const id = useGradientId("halo");
  return (
    <Svg width={size} height={size} viewBox="0 0 400 400">
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={c.halo[0]} stopOpacity={0.68} />
          <Stop offset="0.56" stopColor={c.halo[1]} stopOpacity={0.35} />
          <Stop offset="1" stopColor={c.halo[2]} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx="200" cy="200" r="200" fill={`url(#${id})`} />
    </Svg>
  );
}

/** A wide, faint violet glow for the top of a painting screen (drawn here, no file). */
export function TopGlow({ width, height }: { width: number; height: number }) {
  const id = useGradientId("top");
  return (
    <Svg width={width} height={height}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="0%" rx="70%" ry="100%">
          <Stop offset="0" stopColor={c.topGlow} stopOpacity={0.55} />
          <Stop offset="1" stopColor={c.topGlow} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
    </Svg>
  );
}

function Post({ x, id }: { x: number; id: string }) {
  return (
    <G transform={`translate(${x} 0)`} fill={`url(#${id})`}>
      <Rect x="-6" y="22" width="12" height="79" rx="3" />
      <Rect x="-4" y="35" width="2" height="60" fill={c.goldShine} opacity={0.55} />
      <Circle cy="15" r="14" />
      <Rect x="-13" y="29" width="26" height="8" rx="4" />
      <Rect x="-23" y="99" width="46" height="14" rx="5" />
    </G>
  );
}

/** velvet-rope.svg: a velvet rope between two gold posts, 400 × 114. */
export const VELVET_ROPE_ASPECT = 114 / 400;
export function VelvetRope({ width }: { width: number }) {
  const brass = useGradientId("brass");
  const velvet = useGradientId("velvet");
  return (
    <Svg width={width} height={width * VELVET_ROPE_ASPECT} viewBox="0 0 400 114">
      <Defs>
        <LinearGradient id={brass} x1="0" y1="0" x2="0" y2="1">
          {goldStops()}
        </LinearGradient>
        <LinearGradient id={velvet} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.velvet[0]} />
          <Stop offset="0.5" stopColor={c.velvet[1]} />
          <Stop offset="1" stopColor={c.velvet[2]} />
        </LinearGradient>
      </Defs>
      <Path d="M24 34Q200 138 376 34" stroke={`url(#${velvet})`} strokeWidth={15} fill="none" />
      <Post x={24} id={brass} />
      <Post x={376} id={brass} />
    </Svg>
  );
}

const LEAVES: [number, number, number][] = [
  [9, 17, 20],
  [9, 28, -36],
  [10, 29, 40],
  [14, 39, -55],
  [15, 40, 22],
  [22, 48, -71],
  [24, 49, 3],
  [33, 55, -92],
  [35, 56, -18],
  [45, 60, -107],
];

/** laurel-left.svg / laurel-right.svg: a laurel branch, 52 × 68; the right one is the left one mirrored. */
export const LAUREL_ASPECT = 68 / 52;
export function Laurel({ width, side }: { width: number; side: "left" | "right" }) {
  return (
    <Svg width={width} height={width * LAUREL_ASPECT} viewBox="0 0 52 68">
      <G transform={side === "right" ? "translate(52 0) scale(-1 1)" : undefined}>
        <Path d="M9 14 Q3 45 41 59" fill="none" stroke={c.laurelStem} strokeWidth={2} />
        {LEAVES.map(([x, y, angle]) => (
          <Path key={`${x}-${y}`} transform={`translate(${x} ${y}) rotate(${angle})`} d="M0 0Q-8 -7 0 -16Q8 -7 0 0Z" fill={c.laurel} />
        ))}
      </G>
    </Svg>
  );
}

/** sparkle.svg: a four-pointed gold star. */
export function Sparkle({ size }: { size: number }) {
  const id = useGradientId("star");
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {goldStops()}
        </LinearGradient>
      </Defs>
      <Path fill={`url(#${id})`} d="M14 3Q16 -2 18 3L21 11L29 14Q34 16 29 18L21 21L18 29Q16 34 14 29L11 21L3 18Q-2 16 3 14L11 11Z" />
    </Svg>
  );
}

/** museum.svg: a gold temple front, square. */
export function MuseumIcon({ size }: { size: number }) {
  const id = useGradientId("temple");
  return (
    <Svg width={size} height={size} viewBox="0 0 36 36">
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          {goldStops()}
        </LinearGradient>
      </Defs>
      <Path fill={`url(#${id})`} d="M2 10L17 1Q18 0 19 1L34 10Q37 13 33 13H3Q-1 13 2 10M5 15h5v14H5zM15.5 15h5v14h-5zM26 15h5v14h-5z" />
      <Rect x="1" y="31" width="34" height="4" rx="2" fill={c.gold[1]} />
    </Svg>
  );
}

/** plaque.svg's face: a cream plaque behind text, stretched to any size (its text is laid over it). */
export function PlaqueFace({ width, height }: { width: number; height: number }) {
  const id = useGradientId("plaque");
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={c.plaque[0]} />
          <Stop offset="1" stopColor={c.plaque[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="1" y="1" width={Math.max(0, width - 2)} height={Math.max(0, height - 2)} rx="14" fill={`url(#${id})`} stroke={c.plaqueEdge} strokeWidth={2} />
    </Svg>
  );
}
