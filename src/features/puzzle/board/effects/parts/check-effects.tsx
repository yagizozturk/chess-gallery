import { memo } from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { eventOf } from "@/features/puzzle/board/effects/events";
import { barTransform, clamp01, easeOutCubic, type EffectLayerProps, envelope, squareCenter, useMoments } from "@/features/puzzle/board/effects/layout";
import { replay } from "@/features/puzzle/board/effects/motion";
import { EffectText } from "@/features/puzzle/board/effects/parts/effect-text";
import { GlowArt } from "@/features/puzzle/board/effects/parts/move-effects";
import { BEAM_MS, CHECK_MS } from "@/features/puzzle/board/effects/timing";
import { boardColors } from "@/theme";

// =================================================================================================
// Check (specs/019-board-effects, FR-007): a red beam from every checking piece to the king, a "!" badge
// over the king, and the king's square pulsing red three times. The beams and the badge stand over the
// pieces, the pulse under them.
// =================================================================================================

/** A double check has two checking pieces, never more. */
const BEAMS = [0, 1] as const;
/** The beam starts and ends this far from the pieces' middles, in squares. */
const INSET = 0.28;
/** Longer than the longest check (a1–h8): the beam is a bar shown in part. */
const BAR_SQUARES = 10;
/** Share of the beam's time it takes to reach the king. */
const REACH = 0.22;
/** The badge appears when the beam reaches the king: a share of the badge's own time. */
const BADGE_FROM = (REACH * BEAM_MS) / CHECK_MS;

type BeamValues = {
  kingX: SharedValue<number>;
  kingY: SharedValue<number>;
  fromX: readonly [SharedValue<number>, SharedValue<number>];
  fromY: readonly [SharedValue<number>, SharedValue<number>];
  count: SharedValue<number>;
  progress: SharedValue<number>;
};

/** The beams and the "!" badge, over the pieces. */
export const CheckBeams = memo(function CheckBeams({ events, squareSize, orientation }: EffectLayerProps) {
  const kingX = useSharedValue(0);
  const kingY = useSharedValue(0);
  const fromX0 = useSharedValue(0);
  const fromY0 = useSharedValue(0);
  const fromX1 = useSharedValue(0);
  const fromY1 = useSharedValue(0);
  const count = useSharedValue(0);
  const progress = useSharedValue(1);
  const badge = useSharedValue(1);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      badge.set(1);
      return;
    }
    const check = eventOf(moment, "check");
    if (!check) return;
    const king = squareCenter(check.king, squareSize, orientation);
    kingX.set(king.x);
    kingY.set(king.y);
    const [first, second] = check.attackers.map((square) => squareCenter(square, squareSize, orientation));
    if (first) {
      fromX0.set(first.x);
      fromY0.set(first.y);
    }
    if (second) {
      fromX1.set(second.x);
      fromY1.set(second.y);
    }
    count.set(Math.min(check.attackers.length, BEAMS.length));
    progress.set(replay(check.at, BEAM_MS));
    badge.set(replay(check.at, CHECK_MS));
  });

  const values: BeamValues = { kingX, kingY, fromX: [fromX0, fromX1], fromY: [fromY0, fromY1], count, progress };
  return (
    <>
      {BEAMS.map((index) => (
        <Beam key={`glow${index}`} values={values} index={index} squareSize={squareSize} glow />
      ))}
      {BEAMS.map((index) => (
        <Beam key={`core${index}`} values={values} index={index} squareSize={squareSize} glow={false} />
      ))}
      <CheckBadge kingX={kingX} kingY={kingY} progress={badge} squareSize={squareSize} />
    </>
  );
});

function Beam({ values, index, squareSize, glow }: { values: BeamValues; index: 0 | 1; squareSize: number; glow: boolean }) {
  const { kingX, kingY, fromX, fromY, count, progress } = values;
  const length = squareSize * BAR_SQUARES;
  const thickness = squareSize * (glow ? 0.34 : 0.11);
  const strength = glow ? 0.4 : 1;
  const startX = fromX[index];
  const startY = fromY[index];
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (index >= count.get() || p <= 0 || p >= 1) return { opacity: 0 };
    const x1 = startX.get();
    const y1 = startY.get();
    const x2 = kingX.get();
    const y2 = kingY.get();
    const distance = Math.hypot(x2 - x1, y2 - y1) || 1;
    const inset = INSET * squareSize;
    const ux = (x2 - x1) / distance;
    const uy = (y2 - y1) / distance;
    const reach = easeOutCubic(p / REACH);
    // Shoots from the checking piece to the king, flickers, fades.
    const flicker = 0.85 + 0.15 * Math.sin(p * 40);
    return {
      opacity: strength * flicker * envelope(p, 0.04, 0.55),
      transform: barTransform(x1 + ux * inset, y1 + uy * inset, x2, y2, length, thickness, (Math.max(0, distance - 2 * inset) * reach) / length),
    };
  });
  return <Animated.View style={[styles.part, styles.beam, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

function CheckBadge({
  kingX,
  kingY,
  progress,
  squareSize,
}: {
  kingX: SharedValue<number>;
  kingY: SharedValue<number>;
  progress: SharedValue<number>;
  squareSize: number;
}) {
  const size = Math.round(squareSize * 0.5);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Pops up at the king's top right corner as the beam reaches it, wobbles, then goes.
    const shown = clamp01((p - BADGE_FROM) / 0.1);
    const pop = shown < 1 ? shown * 1.3 : 1.3 - 0.3 * clamp01((p - BADGE_FROM - 0.1) / 0.08);
    const wobble = Math.sin(p * Math.PI * 8) * 10 * (1 - p);
    return {
      opacity: p < BADGE_FROM ? 0 : envelope(p, BADGE_FROM + 0.02, 0.85),
      transform: [
        { translateX: kingX.get() + squareSize * 0.32 - size / 2 },
        { translateY: kingY.get() - squareSize * 0.34 - size / 2 },
        { rotate: `${wobble}deg` },
        { scale: pop },
      ],
    };
  });
  return (
    <Animated.View style={[styles.part, styles.badge, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <EffectText text="!" size={size * 0.72} color={boardColors.checkBadgeText} edge={boardColors.checkBeam} />
    </Animated.View>
  );
}

/** The king's square pulses red, under the pieces. */
export const CheckPulse = memo(function CheckPulse({ events, squareSize, orientation }: EffectLayerProps) {
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const progress = useSharedValue(1);
  const size = squareSize * 1.7;

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      return;
    }
    const check = eventOf(moment, "check");
    if (!check) return;
    const king = squareCenter(check.king, squareSize, orientation);
    x.set(king.x);
    y.set(king.y);
    progress.set(replay(check.at, CHECK_MS));
  });

  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Three beats.
    const beat = 0.5 - 0.5 * Math.cos(p * Math.PI * 6);
    return {
      opacity: 0.95 * beat,
      transform: [{ translateX: x.get() - size / 2 }, { translateY: y.get() - size / 2 }, { scale: 0.7 + 0.3 * beat }],
    };
  });

  return (
    <Animated.View style={[styles.part, { width: size, height: size }, style]}>
      <GlowArt size={size} color={boardColors.checkGlow} id="check" />
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  part: { position: "absolute", left: 0, top: 0 },
  beam: { backgroundColor: boardColors.checkBeam },
  badge: { alignItems: "center", justifyContent: "center", backgroundColor: boardColors.checkBadge },
});
