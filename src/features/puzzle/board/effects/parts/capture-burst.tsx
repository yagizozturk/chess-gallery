import { memo } from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { eventOf } from "@/features/puzzle/board/effects/events";
import { barTransform, easeOutCubic, type EffectLayerProps, hash01, squareCenter, useMoments } from "@/features/puzzle/board/effects/layout";
import { replay } from "@/features/puzzle/board/effects/motion";
import { DEBRIS_MS, debrisCount, PARTICLE_POOLS, RING_MS, STAR_MS } from "@/features/puzzle/board/effects/timing";
import { boardColors } from "@/theme";

// =================================================================================================
// A capture (specs/019-board-effects, FR-005, FR-006): debris of the taken piece flies off its square
// and falls, a ring spreads from the square; a queen or rook taken by the player adds a star of gold
// rays. Fixed pools of views, moved by shared values only: a capture costs no render.
// =================================================================================================

const IVORY = boardColors.whitePiece;
const INK = boardColors.blackPiece;
const GOLD = boardColors.effectSpark;
const LIGHT = boardColors.effectTrail;

/** Each piece of debris keeps its own reach, size and spin, so a burst is uneven but always the same. */
const DEBRIS = Array.from({ length: PARTICLE_POOLS.debris }, (_, index) => ({
  index,
  jitter: (hash01(index, 1) - 0.5) * 0.7,
  reach: 0.9 + hash01(index, 2) * 0.8,
  size: 0.1 + hash01(index, 3) * 0.08,
  spin: (hash01(index, 4) - 0.5) * 10,
  /** 0: a shard of the piece's own colour, 1: a gold spark, 2: a light spark. */
  kind: index % 3,
}));
const RAYS = Array.from({ length: PARTICLE_POOLS.star }, (_, index) => ({
  index,
  angle: ((index + 0.5) / PARTICLE_POOLS.star) * Math.PI * 2,
}));
/** Squares a ray is long at most; the rays are bars shown in part. */
const RAY_SQUARES = 2;

type BurstValues = {
  originX: SharedValue<number>;
  originY: SharedValue<number>;
  count: SharedValue<number>;
  /** 1 when the piece taken was black. */
  dark: SharedValue<number>;
};

export const CaptureBurst = memo(function CaptureBurst({ events, squareSize, orientation }: EffectLayerProps) {
  const originX = useSharedValue(0);
  const originY = useSharedValue(0);
  const count = useSharedValue(0);
  const dark = useSharedValue(0);
  const debris = useSharedValue(1);
  const ring = useSharedValue(1);
  const star = useSharedValue(1);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      debris.set(1);
      ring.set(1);
      star.set(1);
      return;
    }
    const capture = eventOf(moment, "capture");
    if (!capture) return;
    const center = squareCenter(capture.square, squareSize, orientation);
    originX.set(center.x);
    originY.set(center.y);
    count.set(debrisCount(capture.value));
    dark.set(capture.color === "b" ? 1 : 0);
    debris.set(replay(capture.at, DEBRIS_MS));
    ring.set(replay(capture.at, RING_MS));
    if (capture.big) star.set(replay(capture.at, STAR_MS));
  });

  const values = { originX, originY, count, dark };
  return (
    <>
      <Ring values={values} progress={ring} squareSize={squareSize} />
      {RAYS.map((ray) => (
        <Ray key={ray.index} values={values} progress={star} squareSize={squareSize} angle={ray.angle} />
      ))}
      {DEBRIS.map((piece) => (
        <Debris key={piece.index} values={values} progress={debris} squareSize={squareSize} {...piece} />
      ))}
    </>
  );
});

type PartProps = { values: BurstValues; progress: SharedValue<number>; squareSize: number };

function Debris({
  values,
  progress,
  squareSize,
  index,
  jitter,
  reach,
  size,
  spin,
  kind,
}: PartProps & (typeof DEBRIS)[number]) {
  const { originX, originY, count, dark } = values;
  const side = squareSize * size;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    const n = count.get();
    if (index >= n || p <= 0 || p >= 1) return { opacity: 0 };
    // Evenly round the square whatever the count, thrown out fast, then falling.
    const angle = (index / n) * Math.PI * 2 + jitter;
    const out = easeOutCubic(p);
    const x = originX.get() + Math.cos(angle) * reach * squareSize * out;
    const y = originY.get() + Math.sin(angle) * reach * squareSize * out + 0.9 * squareSize * p * p;
    return {
      opacity: 1 - p * p,
      backgroundColor: kind === 0 ? (dark.get() === 1 ? INK : IVORY) : kind === 1 ? GOLD : LIGHT,
      transform: [{ translateX: x - side / 2 }, { translateY: y - side / 2 }, { rotate: `${spin * p}rad` }, { scale: 1 - 0.45 * p }],
    };
  });
  return <Animated.View style={[styles.part, { width: side, height: side, borderRadius: kind === 0 ? side * 0.2 : side / 2 }, style]} />;
}

function Ring({ values, progress, squareSize }: PartProps) {
  const { originX, originY } = values;
  const size = squareSize * 2.4;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    return {
      opacity: 0.9 * (1 - p),
      transform: [{ translateX: originX.get() - size / 2 }, { translateY: originY.get() - size / 2 }, { scale: 0.2 + 0.8 * easeOutCubic(p) }],
    };
  });
  return (
    <Animated.View
      style={[styles.part, styles.ring, { width: size, height: size, borderRadius: size / 2, borderWidth: Math.max(2, squareSize * 0.07) }, style]}
    />
  );
}

function Ray({ values, progress, squareSize, angle }: PartProps & { angle: number }) {
  const { originX, originY } = values;
  const length = squareSize * RAY_SQUARES;
  const thickness = Math.max(3, squareSize * 0.12);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    const out = easeOutCubic(p);
    const inner = (0.25 + 0.55 * out) * squareSize;
    const outer = (0.55 + 1.35 * out) * squareSize;
    const x = originX.get() + Math.cos(angle) * inner;
    const y = originY.get() + Math.sin(angle) * inner;
    return {
      opacity: 1 - p * p,
      transform: barTransform(x, y, x + Math.cos(angle), y + Math.sin(angle), length, thickness, (outer - inner) / length),
    };
  });
  return <Animated.View style={[styles.part, styles.ray, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

const styles = StyleSheet.create({
  part: { position: "absolute", left: 0, top: 0 },
  ring: { borderColor: boardColors.effectRing },
  ray: { backgroundColor: boardColors.effectStar },
});
