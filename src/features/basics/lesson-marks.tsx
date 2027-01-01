import type { Square } from "chess.js";
import { memo, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import Animated, { cancelAnimation, type SharedValue, useAnimatedProps, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Circle, Path } from "react-native-svg";

import { squaresBetween } from "@/features/basics/lesson-path";
import { arrowPath, barTransform, clamp01, easeOutCubic, hash01, knightCorner, type Point, slideEase, squareCenter } from "@/features/puzzle/board/effects/layout";
import { after, chain, easeInOut, linear, loop, to } from "@/features/puzzle/board/effects/motion";
import { GlowArt } from "@/features/puzzle/board/effects/parts/move-effects";
import { parseUci, type Uci } from "@/features/puzzle/engine/uci";
import { basicsColors } from "@/theme";

// =================================================================================================
// What a lesson draws on the board (specs/038-learn-the-basics): the squares a piece can go to lighting up
// one by one, the glowing square to reach, the red ones a king may not enter, the arrow, the knight's L, the
// stars, the bishop's paint, the light a pawn becomes a queen in. Each part starts by itself when it
// mounts; `animated` false (the board effects are off): it is simply there. White is always at the bottom.
// =================================================================================================

const AnimatedPath = Animated.createAnimatedComponent(Path);

type PartProps = { squareSize: number; animated: boolean };

const centerOf = (square: Square, squareSize: number): Point => squareCenter(square, squareSize, "white");

/** A 0 → 1 that runs once from when the part mounts; 1 at once when nothing moves. */
function useOnce(animated: boolean, delay: number, ms: number, easing?: Parameters<typeof to>[2]): SharedValue<number> {
  const progress = useSharedValue(animated ? 0 : 1);
  useEffect(() => {
    if (animated) progress.set(after(delay, to(1, ms, easing)));
    return () => cancelAnimation(progress);
    // Once: a part's timing is fixed when it mounts.
  }, []);
  return progress;
}

/** A 0 → 1 that runs over and over; 0 when nothing moves. */
function useCycle(animated: boolean, ms: number): SharedValue<number> {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (!animated) return;
    progress.set(loop(to(1, ms, linear), -1));
    return () => cancelAnimation(progress);
  }, [animated, ms, progress]);
  return progress;
}

// ---- Squares (under the pieces) -------------------------------------------------------------------

/** From one square to the next, and the longest all of them take however many they are. */
const LIT_STEP_MS = 75;
const LIT_ALL_MS = 1200;
const LIT_FROM_MS = 250;
const LIT_MS = 260;
const SQUARE_INSET = 0.06;

/** When the last of this many squares is lit. */
export function litUntilMs(count: number): number {
  return count === 0 ? 0 : LIT_FROM_MS + Math.min(LIT_STEP_MS * count, LIT_ALL_MS);
}

/** The squares the piece can go to, lit in their order, then the red ones it may not. */
export const LitSquares = memo(function LitSquares({ squares, danger = [], squareSize, animated }: PartProps & { squares: readonly Square[]; danger?: readonly Square[] }) {
  const step = Math.min(LIT_STEP_MS, LIT_ALL_MS / Math.max(1, squares.length));
  return (
    <>
      {squares.map((square, index) => (
        <LitSquare key={square} square={square} delay={LIT_FROM_MS + index * step} squareSize={squareSize} animated={animated} />
      ))}
      {danger.map((square, index) => (
        <LitSquare key={square} square={square} delay={litUntilMs(squares.length) + index * LIT_STEP_MS} danger squareSize={squareSize} animated={animated} />
      ))}
    </>
  );
});

function LitSquare({ square, delay, danger = false, squareSize, animated }: PartProps & { square: Square; delay: number; danger?: boolean }) {
  const shown = useOnce(animated, delay, LIT_MS);
  const { x, y } = centerOf(square, squareSize);
  const size = squareSize * (1 - 2 * SQUARE_INSET);
  const style = useAnimatedStyle(() => {
    const p = shown.get();
    return { opacity: p, transform: [{ scale: 0.55 + 0.45 * p }] };
  });
  const mark = size * 0.42;
  return (
    <Animated.View
      style={[
        styles.square,
        danger ? styles.danger : styles.lit,
        { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size * 0.16 },
        style,
      ]}
    >
      {danger ? (
        <Svg width={mark} height={mark} viewBox="0 0 20 20">
          <Path d="M3 3 L17 17 M17 3 L3 17" stroke={basicsColors.dangerMark} strokeWidth={4} strokeLinecap="round" />
        </Svg>
      ) : null}
    </Animated.View>
  );
}

const TARGET_MS = 1400;

/** The one square to reach: it glows, and a ring spreads from it again and again. */
export const GlowingTarget = memo(function GlowingTarget({ square, squareSize, animated }: PartProps & { square: Square }) {
  const shown = useOnce(animated, LIT_FROM_MS, LIT_MS);
  const cycle = useCycle(animated, TARGET_MS);
  const { x, y } = centerOf(square, squareSize);
  const size = squareSize * (1 - 2 * SQUARE_INSET);
  const place = { left: x - size / 2, top: y - size / 2, width: size, height: size, borderRadius: size * 0.16 };
  const faceStyle = useAnimatedStyle(() => {
    const beat = 0.5 - 0.5 * Math.cos(cycle.get() * Math.PI * 2);
    return { opacity: shown.get() * (animated ? 0.72 + 0.28 * beat : 1), transform: [{ scale: (0.55 + 0.45 * shown.get()) * (animated ? 0.97 + 0.05 * beat : 1) }] };
  });
  const ringStyle = useAnimatedStyle(() => {
    const p = cycle.get();
    return { opacity: animated ? shown.get() * 0.9 * (1 - p) : 0, transform: [{ scale: 0.9 + 0.65 * easeOutCubic(p) }] };
  });
  return (
    <>
      <Animated.View style={[styles.square, styles.ring, place, { borderWidth: Math.max(2, squareSize * 0.07) }, ringStyle]} />
      <Animated.View style={[styles.square, styles.target, place, { borderWidth: Math.max(2, squareSize * 0.06) }, faceStyle]} />
    </>
  );
});

/** The player's king under attack: its square stays red until it is safe. */
export const AttackedSquare = memo(function AttackedSquare({ square, squareSize, animated }: PartProps & { square: Square }) {
  const shown = useOnce(animated, LIT_FROM_MS, LIT_MS);
  const { x, y } = centerOf(square, squareSize);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() }));
  return <Animated.View style={[styles.square, styles.danger, { left: x - squareSize / 2, top: y - squareSize / 2, width: squareSize, height: squareSize }, style]} />;
});

// ---- The arrow and the knight's L (over the pieces) -------------------------------------------------

const ARROW_MS = 420;
const ARROW_PULSE_MS = 900;

/** The move to make: drawn from the piece to its square, a knight's as an L; then it breathes. */
export const LessonArrowMark = memo(function LessonArrowMark({ uci, knight, delay, squareSize, animated }: PartProps & { uci: Uci; knight: boolean; delay: number }) {
  const drawn = useOnce(animated, delay, ARROW_MS, easeInOut);
  const breath = useSharedValue(0);
  useEffect(() => {
    if (animated) breath.set(after(delay + ARROW_MS, loop(to(1, ARROW_PULSE_MS, easeInOut), -1, true)));
    return () => cancelAnimation(breath);
    // Once: another arrow is another part (its key).
  }, []);
  const { from, to: target } = parseUci(uci);
  const start = centerOf(from, squareSize);
  const end = centerOf(target, squareSize);
  const { line, head, length } = arrowPath(knight ? [start, knightCorner(start, end), end] : [start, end], {
    inset: squareSize * 0.34,
    tipInset: squareSize * 0.08,
    head: squareSize * 0.4,
  });
  const board = squareSize * 8;
  const style = useAnimatedStyle(() => ({ opacity: 1 - 0.3 * breath.get() }));
  const lineProps = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.get()), opacity: drawn.get() > 0 ? 1 : 0 }));
  const headProps = useAnimatedProps(() => ({ opacity: clamp01((drawn.get() - 0.8) / 0.2) }));
  const width = squareSize * 0.17;
  const edge = squareSize * 0.07;
  return (
    <Animated.View style={[styles.part, { width: board, height: board }, style]}>
      <Svg width={board} height={board}>
        {/* The pale edge first, then the arrow over it. */}
        <AnimatedPath d={line} stroke={basicsColors.arrowEdge} strokeWidth={width + 2 * edge} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[length, length]} animatedProps={lineProps} />
        <AnimatedPath d={head} stroke={basicsColors.arrowEdge} strokeWidth={edge * 2.4} strokeLinejoin="round" fill={basicsColors.arrowEdge} animatedProps={headProps} />
        <AnimatedPath d={line} stroke={basicsColors.arrow} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[length, length]} animatedProps={lineProps} />
        <AnimatedPath d={head} stroke={basicsColors.arrow} strokeWidth={squareSize * 0.05} strokeLinejoin="round" fill={basicsColors.arrow} animatedProps={headProps} />
      </Svg>
    </Animated.View>
  );
});

/** The L of the jump just made, drawn while the knight is in the air; it stays until the next one. */
export const KnightTrace = memo(function KnightTrace({ uci, travelMs, squareSize, animated }: PartProps & { uci: Uci; travelMs: number }) {
  const drawn = useOnce(animated, 0, Math.max(travelMs, 260), linear);
  const { from, to: target } = parseUci(uci);
  const start = centerOf(from, squareSize);
  const end = centerOf(target, squareSize);
  const corner = knightCorner(start, end);
  const length = Math.hypot(corner.x - start.x, corner.y - start.y) + Math.hypot(end.x - corner.x, end.y - corner.y);
  const line = `M ${start.x} ${start.y} L ${corner.x} ${corner.y} L ${end.x} ${end.y}`;
  const props = useAnimatedProps(() => ({ strokeDashoffset: length * (1 - drawn.get()) }));
  const board = squareSize * 8;
  return (
    <View style={[styles.part, { width: board, height: board }]}>
      <Svg width={board} height={board}>
        <AnimatedPath d={line} stroke={basicsColors.traceEdge} strokeWidth={squareSize * 0.2} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[length, length]} animatedProps={props} />
        <AnimatedPath d={line} stroke={basicsColors.trace} strokeWidth={squareSize * 0.12} strokeLinecap="round" strokeLinejoin="round" fill="none" strokeDasharray={[length, length]} animatedProps={props} />
        <Circle cx={start.x} cy={start.y} r={squareSize * 0.15} fill={basicsColors.trace} stroke={basicsColors.traceEdge} strokeWidth={squareSize * 0.04} />
      </Svg>
    </View>
  );
});

// ---- The bishop's paint (under the pieces) ----------------------------------------------------------

/** Two splats in a box of 100, and the drops beside them. */
const SPLATS = [
  {
    d: "M50 8 C66 5 80 13 86 27 C93 41 97 57 88 71 C80 86 63 94 47 92 C29 91 13 82 8 65 C3 50 6 35 17 23 C26 13 37 9 50 8 Z",
    drops: [[92, 88, 6], [9, 12, 5]],
  },
  {
    d: "M46 9 C60 2 79 10 88 25 C97 39 90 52 93 65 C95 80 78 93 61 90 C46 88 34 97 20 87 C6 77 9 60 6 46 C4 30 30 17 46 9 Z",
    drops: [[95, 14, 5], [6, 93, 6]],
  },
] as const;
const SPLAT = 0.84;
const SPLAT_MS = 220;
/** A piece that was dropped did not slide: its stroke still takes this long. */
const STROKE_MIN_MS = 220;
const BAR_SQUARES = 10;

/** A stroke for every move of the bishop, a splat on every square it passed: it never leaves its colour. */
export const PaintTrail = memo(function PaintTrail({ moves, squareSize, animated }: PartProps & { moves: readonly { uci: Uci; travelMs: number }[] }) {
  return (
    <>
      {moves.map(({ uci, travelMs }, index) => (
        <PaintStroke key={index} index={index} uci={uci} travelMs={travelMs} squareSize={squareSize} animated={animated} />
      ))}
    </>
  );
});

function PaintStroke({ index, uci, travelMs, squareSize, animated }: PartProps & { index: number; uci: Uci; travelMs: number }) {
  const ms = Math.max(travelMs, STROKE_MIN_MS);
  const progress = useOnce(animated, 0, ms, linear);
  const color = basicsColors.paint[index % basicsColors.paint.length]!;
  const { from, to: target } = parseUci(uci);
  const start = centerOf(from, squareSize);
  const end = centerOf(target, squareSize);
  const length = squareSize * BAR_SQUARES;
  const share = Math.hypot(end.x - start.x, end.y - start.y) / length;
  const thickness = squareSize * 0.36;
  const style = useAnimatedStyle(() => ({
    transform: barTransform(start.x, start.y, end.x, end.y, length, thickness, slideEase(progress.get()) * share),
  }));
  const squares = squaresBetween(from, target);
  return (
    <>
      <Animated.View style={[styles.part, { width: length, height: thickness, backgroundColor: color }, style]} />
      {squares.map((square, far) => (
        <Splat key={square} square={square} color={color} seed={index * 8 + far} delay={(ms * far) / (squares.length - 1)} squareSize={squareSize} animated={animated} />
      ))}
    </>
  );
}

function Splat({ square, color, seed, delay, squareSize, animated }: PartProps & { square: Square; color: string; seed: number; delay: number }) {
  const shown = useOnce(animated, delay, SPLAT_MS);
  const { x, y } = centerOf(square, squareSize);
  const size = squareSize * SPLAT;
  const turn = Math.round(hash01(seed, 7) * 360);
  const style = useAnimatedStyle(() => ({ opacity: shown.get() > 0 ? 1 : 0, transform: [{ rotate: `${turn}deg` }, { scale: 0.3 + 0.7 * shown.get() }] }));
  const art = SPLATS[seed % SPLATS.length]!;
  return (
    <Animated.View style={[styles.square, { left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
      <Svg width={size} height={size} viewBox="0 0 100 100">
        <Path d={art.d} fill={color} />
        {art.drops.map(([cx, cy, r]) => (
          <Circle key={cx} cx={cx} cy={cy} r={r} fill={color} />
        ))}
      </Svg>
    </Animated.View>
  );
}

// ---- Stars (over the pieces) ------------------------------------------------------------------------

const STAR_SIZE = 0.78;
const STAR_TWINKLE_MS = 1600;
const STAR_POP_MS = 520;
const SPARKS = 6;
/** A star's outline in a box of 100. */
const STAR_PATH = Array.from({ length: 10 }, (_, index) => {
  const angle = -Math.PI / 2 + (index * Math.PI) / 5;
  const reach = index % 2 === 0 ? 41 : 20;
  return `${index === 0 ? "M" : "L"} ${(50 + Math.cos(angle) * reach).toFixed(1)} ${(53 + Math.sin(angle) * reach).toFixed(1)}`;
}).join(" ") + " Z";

/** The stars to collect; a star taken pops and flies off. */
export const Stars = memo(function Stars({ squares, left, squareSize, animated }: PartProps & { squares: readonly Square[]; left: readonly Square[] }) {
  return (
    <>
      {squares.map((square, index) => (
        <Star key={square} square={square} taken={!left.includes(square)} phase={index / squares.length} squareSize={squareSize} animated={animated} />
      ))}
    </>
  );
});

function Star({ square, taken, phase, squareSize, animated }: PartProps & { square: Square; taken: boolean; phase: number }) {
  const cycle = useCycle(animated, STAR_TWINKLE_MS);
  const gone = useSharedValue(0);
  useEffect(() => {
    if (taken) gone.set(animated ? to(1, STAR_POP_MS, linear) : 1);
  }, [animated, gone, taken]);
  const { x, y } = centerOf(square, squareSize);
  const size = squareSize * STAR_SIZE;
  const style = useAnimatedStyle(() => {
    const g = gone.get();
    const twinkle = Math.sin((cycle.get() + phase) * Math.PI * 2);
    return {
      opacity: g >= 1 ? 0 : 1 - g * g,
      transform: [
        { translateY: -1.1 * squareSize * easeOutCubic(g) },
        { rotate: `${(animated ? 5 * twinkle : 0) + 70 * g}deg` },
        { scale: (1 + (animated ? 0.06 * twinkle : 0)) * (1 + 0.65 * easeOutCubic(g * 1.4)) },
      ],
    };
  });
  return (
    <>
      {animated ? Array.from({ length: SPARKS }, (_, index) => <StarSpark key={index} index={index} gone={gone} center={{ x, y }} squareSize={squareSize} />) : null}
      <Animated.View style={[styles.square, { left: x - size / 2, top: y - size / 2, width: size, height: size }, style]}>
        <Svg width={size} height={size} viewBox="0 0 100 100">
          <Path d={STAR_PATH} fill={basicsColors.starEdge} stroke={basicsColors.starEdge} strokeWidth={16} strokeLinejoin="round" />
          <Path d={STAR_PATH} fill={basicsColors.star} stroke={basicsColors.star} strokeWidth={6} strokeLinejoin="round" />
          <Path d="M37 47 L46 27" stroke={basicsColors.starShine} strokeWidth={6} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </>
  );
}

function StarSpark({ index, gone, center, squareSize }: { index: number; gone: SharedValue<number>; center: Point; squareSize: number }) {
  const angle = ((index + 0.5) / SPARKS) * Math.PI * 2;
  const size = squareSize * 0.14;
  const style = useAnimatedStyle(() => {
    const g = gone.get();
    if (g <= 0 || g >= 1) return { opacity: 0 };
    const out = (0.3 + 0.75 * easeOutCubic(g)) * squareSize;
    return {
      opacity: 1 - g,
      transform: [{ translateX: center.x + Math.cos(angle) * out - size / 2 }, { translateY: center.y + Math.sin(angle) * out - size / 2 }, { scale: 1 - 0.5 * g }],
    };
  });
  return <Animated.View style={[styles.part, styles.spark, { width: size, height: size, borderRadius: size / 2 }, style]} />;
}

// ---- The pawn becomes a queen (over the pieces) -------------------------------------------------------

/** After the light has covered the pawn. */
const LIGHT_OUT_MS = 620;
const LIGHT_RAYS = 8;

/** Light gathers on the square until the pawn is hidden in it, then opens on the queen. */
export const PromotionLight = memo(function PromotionLight({ square, coverMs, squareSize }: { square: Square; coverMs: number; squareSize: number }) {
  /** 0 → 1: gathers; 1 → 2: opens. */
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(chain(to(1, coverMs, easeInOut), to(2, LIGHT_OUT_MS)));
    return () => cancelAnimation(progress);
    // Once: it plays when it mounts.
  }, []);
  const { x, y } = centerOf(square, squareSize);
  const glow = squareSize * 3.4;
  const core = squareSize * 1.15;
  const glowStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const out = Math.max(0, p - 1);
    return { opacity: Math.min(p, 1) * (1 - out), transform: [{ scale: 0.35 + 0.5 * Math.min(p, 1) + 0.35 * out }] };
  });
  const coreStyle = useAnimatedStyle(() => {
    const p = progress.get();
    const out = Math.max(0, p - 1);
    // White enough at 1 that the change of pieces under it is not seen.
    return { opacity: clamp01(1.25 * Math.min(p, 1)) * (1 - clamp01(out * 1.5)), transform: [{ scale: 0.3 + 0.7 * Math.min(p, 1) + 0.5 * out }] };
  });
  return (
    <>
      <Animated.View style={[styles.square, { left: x - glow / 2, top: y - glow / 2, width: glow, height: glow }, glowStyle]}>
        <GlowArt size={glow} color={basicsColors.lightGlow} id="promotion" />
      </Animated.View>
      {Array.from({ length: LIGHT_RAYS }, (_, index) => (
        <LightRay key={index} index={index} progress={progress} center={{ x, y }} squareSize={squareSize} />
      ))}
      <Animated.View style={[styles.square, styles.core, { left: x - core / 2, top: y - core / 2, width: core, height: core, borderRadius: core / 2 }, coreStyle]} />
    </>
  );
});

function LightRay({ index, progress, center, squareSize }: { index: number; progress: SharedValue<number>; center: Point; squareSize: number }) {
  const angle = (index / LIGHT_RAYS) * Math.PI * 2 + Math.PI / 8;
  const length = squareSize * 2;
  const thickness = Math.max(3, squareSize * 0.11);
  const style = useAnimatedStyle(() => {
    const out = progress.get() - 1;
    if (out <= 0 || out >= 1) return { opacity: 0 };
    const far = easeOutCubic(out);
    const inner = (0.4 + 0.8 * far) * squareSize;
    const outer = (0.6 + 1.5 * far) * squareSize;
    const x = center.x + Math.cos(angle) * inner;
    const y = center.y + Math.sin(angle) * inner;
    return { opacity: 1 - out, transform: barTransform(x, y, x + Math.cos(angle), y + Math.sin(angle), length, thickness, (outer - inner) / length) };
  });
  return <Animated.View style={[styles.part, styles.spark, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

const styles = StyleSheet.create({
  part: { position: "absolute", left: 0, top: 0 },
  square: { position: "absolute", alignItems: "center", justifyContent: "center" },
  lit: { backgroundColor: basicsColors.lit, borderWidth: 2, borderColor: basicsColors.litEdge },
  danger: { backgroundColor: basicsColors.danger },
  target: { backgroundColor: basicsColors.target, borderColor: basicsColors.targetEdge },
  ring: { borderColor: basicsColors.targetEdge },
  spark: { backgroundColor: basicsColors.star },
  core: { backgroundColor: basicsColors.light },
});
