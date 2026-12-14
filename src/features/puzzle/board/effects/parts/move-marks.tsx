import { memo } from "react";
import { StyleSheet } from "react-native";
import Animated, { useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { type BoardEvent, eventOf } from "@/features/puzzle/board/effects/events";
import { clamp01, easeOutCubic, type EffectLayerProps, envelope, squareCenter, useMoments } from "@/features/puzzle/board/effects/layout";
import { replay } from "@/features/puzzle/board/effects/motion";
import { EffectText } from "@/features/puzzle/board/effects/parts/effect-text";
import { BRILLIANT_MS, MARK_MS, WRONG_MARK_MS } from "@/features/puzzle/board/effects/timing";
import { puzzleColors } from "@/theme";

// =================================================================================================
// The verdict on a move, at its piece's top right corner (specs/019-board-effects, FR-013): a big "!"
// on a critical right move, a bigger "??" that shakes on a wrong one, "!!" with a halo on the move that
// solves the puzzle. One view each, moved by shared values.
// =================================================================================================

type MarkKind = "good" | "bad" | "brilliant";

const MARKS = {
  good: { text: "!", color: puzzleColors.markGood, size: 0.62, ms: MARK_MS },
  bad: { text: "??", color: puzzleColors.markBad, size: 0.82, ms: WRONG_MARK_MS },
  brilliant: { text: "!!", color: puzzleColors.markBrilliant, size: 0.74, ms: BRILLIANT_MS },
} as const;

/** The square and start of the mark of `kind` in a moment, if it has one. */
function markOf(kind: MarkKind, moment: readonly BoardEvent[]) {
  switch (kind) {
    case "good": {
      const correct = eventOf(moment, "correct");
      return correct?.critical ? correct : undefined;
    }
    case "bad":
      return eventOf(moment, "wrong");
    case "brilliant":
      return eventOf(moment, "solved");
  }
}

export const MoveMarks = memo(function MoveMarks(props: EffectLayerProps) {
  return (
    <>
      <Mark kind="good" {...props} />
      <Mark kind="bad" {...props} />
      <Mark kind="brilliant" {...props} />
    </>
  );
});

function Mark({ kind, events, squareSize, orientation }: EffectLayerProps & { kind: MarkKind }) {
  const { text, color, size: share, ms } = MARKS[kind];
  const size = Math.round(squareSize * share);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const progress = useSharedValue(1);
  const shakes = kind === "bad";
  const halo = kind === "brilliant";

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      return;
    }
    const mark = markOf(kind, moment);
    if (!mark) return;
    const center = squareCenter(mark.square, squareSize, orientation);
    x.set(center.x + squareSize * 0.38);
    y.set(center.y - squareSize * 0.38);
    progress.set(replay(mark.at, ms));
  });

  const badgeStyle = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Pops in too big and settles; "??" shakes as it does, the others tilt into place.
    const shown = clamp01(p / 0.12);
    const scale = shown < 1 ? 1.35 * easeOutCubic(shown) : 1.35 - 0.35 * clamp01((p - 0.12) / 0.1);
    const fade = 1 - p;
    const turn = shakes ? Math.sin(p * 46) * 18 * fade : -12 * (1 - clamp01(p / 0.25));
    const jolt = shakes ? Math.sin(p * 63) * size * 0.07 * fade : 0;
    return {
      opacity: envelope(p, 0.04, halo ? 0.85 : 0.7),
      transform: [{ translateX: x.get() - size / 2 + jolt }, { translateY: y.get() - size / 2 }, { rotate: `${turn}deg` }, { scale }],
    };
  });

  const haloStyle = useAnimatedStyle(() => {
    const p = progress.get();
    if (!halo || p <= 0.08 || p >= 1) return { opacity: 0 };
    // Three rings spread from the badge.
    const ring = (p * 3) % 1;
    return {
      opacity: 0.45 * (1 - ring) * envelope(p, 0.12, 0.85),
      transform: [{ translateX: x.get() - size / 2 }, { translateY: y.get() - size / 2 }, { scale: 1 + 0.9 * ring }],
    };
  });

  return (
    <>
      {halo ? <Animated.View style={[styles.part, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, haloStyle]} /> : null}
      <Animated.View style={[styles.part, styles.badge, { width: size, height: size, borderRadius: size / 2, backgroundColor: color }, badgeStyle]}>
        <EffectText text={text} size={size * (text.length > 1 ? 0.52 : 0.66)} color={puzzleColors.markText} />
      </Animated.View>
    </>
  );
}

const styles = StyleSheet.create({
  part: { position: "absolute", left: 0, top: 0 },
  badge: { alignItems: "center", justifyContent: "center", borderWidth: 2, borderColor: puzzleColors.markText },
});
