import { memo } from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Defs, LinearGradient, RadialGradient, Rect, Circle, Stop } from "react-native-svg";

import { eventOf } from "@/features/puzzle/board/effects/events";
import {
  barTransform,
  clamp01,
  easeOutCubic,
  type EffectLayerProps,
  envelope,
  slideEase,
  squareCenter,
  useMoments,
} from "@/features/puzzle/board/effects/layout";
import { after, chain, linear, replay, to } from "@/features/puzzle/board/effects/motion";
import { COLUMN_MS, LAND_GLOW_MS, PARTICLE_POOLS, TRAIL_MIN_MS } from "@/features/puzzle/board/effects/timing";
import { boardColors } from "@/theme";

// =================================================================================================
// A move (specs/019-board-effects, FR-004): a short bright trail behind the piece while it slides,
// then a light column over it and a glow on its square when it lands. The trail and the glow sit under
// the pieces, so the piece covers the trail's head; the column stands over it.
// =================================================================================================

/** How far the trail's tail runs behind its head, as a share of the move. */
const TAIL = 0.55;
const TRAIL_END = 1 + TAIL;
/** Longer than the longest move (a1–h8 is 9.9 squares): the trail is a bar shown in part. */
const BAR_SQUARES = 10;
/** Sparks along the trail, from the head back. */
const SPARKS = Array.from({ length: PARTICLE_POOLS.trail - 1 }, (_, index) => ({
  along: 0.12 + index * 0.3,
  size: 0.3 - index * 0.07,
  opacity: 1 - index * 0.25,
  color: index % 2 === 0 ? boardColors.effectSpark : boardColors.effectTrail,
}));

type TrailValues = {
  fromX: SharedValue<number>;
  fromY: SharedValue<number>;
  toX: SharedValue<number>;
  toY: SharedValue<number>;
  progress: SharedValue<number>;
};

export const MoveTrail = memo(function MoveTrail({ events, squareSize, orientation }: EffectLayerProps) {
  const fromX = useSharedValue(0);
  const fromY = useSharedValue(0);
  const toX = useSharedValue(0);
  const toY = useSharedValue(0);
  const progress = useSharedValue(TRAIL_END);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(TRAIL_END);
      return;
    }
    const move = eventOf(moment, "move");
    if (!move) return;
    const from = squareCenter(move.from, squareSize, orientation);
    const target = squareCenter(move.to, squareSize, orientation);
    fromX.set(from.x);
    fromY.set(from.y);
    toX.set(target.x);
    toY.set(target.y);
    // In step with the slide; a dropped piece gets a quick streak from where it came.
    const travel = Math.max(move.travelMs, TRAIL_MIN_MS);
    progress.set(chain(to(0, 0), after(move.at - move.travelMs, to(TRAIL_END, travel * TRAIL_END, linear))));
  });

  const values = { fromX, fromY, toX, toY, progress };
  return (
    <>
      <TrailStreak values={values} squareSize={squareSize} />
      {SPARKS.map((spark, index) => (
        <TrailSpark key={index} values={values} squareSize={squareSize} {...spark} />
      ))}
    </>
  );
});

function TrailStreak({ values, squareSize }: { values: TrailValues; squareSize: number }) {
  const { fromX, fromY, toX, toY, progress } = values;
  const length = squareSize * BAR_SQUARES;
  const thickness = squareSize * 0.3;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= TRAIL_END) return { opacity: 0 };
    const head = slideEase(p);
    const tail = slideEase(p - TAIL);
    const dx = toX.get() - fromX.get();
    const dy = toY.get() - fromY.get();
    const distance = Math.hypot(dx, dy);
    const fade = p <= 1 ? 1 : 1 - (p - 1) / TAIL;
    return {
      opacity: 0.8 * fade,
      transform: barTransform(fromX.get() + dx * tail, fromY.get() + dy * tail, toX.get(), toY.get(), length, thickness, ((head - tail) * distance) / length),
    };
  });
  return <Animated.View style={[styles.streak, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

function TrailSpark({
  values,
  squareSize,
  along,
  size,
  opacity,
  color,
}: { values: TrailValues; squareSize: number; along: number; size: number; opacity: number; color: string }) {
  const { fromX, fromY, toX, toY, progress } = values;
  const side = squareSize * size;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= TRAIL_END) return { opacity: 0 };
    const head = slideEase(p);
    const tail = slideEase(p - TAIL);
    // `along` of the way from the head back to the tail, wobbling across the path.
    const at = head - (head - tail) * along;
    const dx = toX.get() - fromX.get();
    const dy = toY.get() - fromY.get();
    const distance = Math.hypot(dx, dy) || 1;
    const wobble = Math.sin(p * 18 + along * 9) * squareSize * 0.08;
    const x = fromX.get() + dx * at - (dy / distance) * wobble;
    const y = fromY.get() + dy * at + (dx / distance) * wobble;
    const fade = p <= 1 ? 1 : 1 - (p - 1) / TAIL;
    return {
      opacity: opacity * fade,
      transform: [{ translateX: x - side / 2 }, { translateY: y - side / 2 }, { scale: 0.6 + 0.4 * fade }],
    };
  });
  return <Animated.View style={[styles.dot, { width: side, height: side, borderRadius: side / 2, backgroundColor: color }, style]} />;
}

/** The light column over a piece that landed. */
export const LightColumn = memo(function LightColumn({ events, squareSize, orientation }: EffectLayerProps) {
  const x = useSharedValue(0);
  const bottom = useSharedValue(0);
  const progress = useSharedValue(1);
  const width = squareSize * 0.66;
  const height = squareSize * 2.2;

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      return;
    }
    const move = eventOf(moment, "move");
    if (!move) return;
    const center = squareCenter(move.to, squareSize, orientation);
    x.set(center.x);
    bottom.set(center.y + squareSize * 0.42);
    progress.set(replay(move.at, COLUMN_MS));
  });

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Shoots up from the square, then fades; the bottom stays on the square.
    const grow = 0.2 + 0.8 * easeOutCubic(p / 0.45);
    return {
      opacity: 0.85 * envelope(p, 0.12, 0.35),
      transform: [{ translateX: x.get() - width / 2 }, { translateY: bottom.get() - height / 2 - (grow * height) / 2 }, { scaleY: grow }],
    };
  });

  return (
    <Animated.View style={[styles.layer, { width, height }, style]}>
      <Svg width={width} height={height}>
        <Defs>
          <LinearGradient id="column" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={boardColors.effectLight} stopOpacity={0} />
            <Stop offset="0.6" stopColor={boardColors.effectLight} stopOpacity={0.45} />
            <Stop offset="1" stopColor={boardColors.effectLight} stopOpacity={0.95} />
          </LinearGradient>
        </Defs>
        <Rect width={width} height={height} rx={width / 2} fill="url(#column)" />
      </Svg>
    </Animated.View>
  );
});

/** The glow of the square a piece lands on. */
export const LandGlow = memo(function LandGlow({ events, squareSize, orientation }: EffectLayerProps) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const progress = useSharedValue(1);
  const size = squareSize * 1.8;

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      return;
    }
    const move = eventOf(moment, "move");
    if (!move) return;
    const center = squareCenter(move.to, squareSize, orientation);
    x.set(center.x);
    y.set(center.y);
    progress.set(replay(move.at, LAND_GLOW_MS));
  });

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    return {
      opacity: 0.95 * envelope(p, 0.18, 0.3),
      transform: [{ translateX: x.get() - size / 2 }, { translateY: y.get() - size / 2 }, { scale: 0.55 + 0.6 * easeOutCubic(clamp01(p * 1.6)) }],
    };
  });

  return (
    <Animated.View style={[styles.layer, { width: size, height: size }, style]}>
      <GlowArt size={size} color={boardColors.effectGlow} id="land" />
    </Animated.View>
  );
});

/** A round glow, brightest in the middle. */
export function GlowArt({ size, color, id }: { size: number; color: string; id: string }) {
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={0.95} />
          <Stop offset="0.45" stopColor={color} stopOpacity={0.5} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={size / 2} cy={size / 2} r={size / 2} fill={`url(#${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  layer: { position: "absolute", left: 0, top: 0 },
  streak: { position: "absolute", left: 0, top: 0, backgroundColor: boardColors.effectTrail },
  dot: { position: "absolute", left: 0, top: 0 },
});
