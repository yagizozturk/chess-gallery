import { memo } from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { barTransform, envelope, hash01, type Point, useMoments } from "@/features/puzzle/board/effects/layout";
import { replay } from "@/features/puzzle/board/effects/motion";
import { BRILLIANT_MS, PARTICLE_POOLS } from "@/features/puzzle/board/effects/timing";
import { puzzleColors } from "@/theme";

// =================================================================================================
// Speed lines behind the board during the solving move's scene (specs/019-board-effects, FR-014): thin
// light streaks shooting out from the board's middle, each out of step with the others. The board hides
// their inner ends, so they seem to burst from behind it.
// =================================================================================================

const LINES = Array.from({ length: PARTICLE_POOLS.speedLines }, (_, index) => ({
  index,
  angle: ((index + 0.5) / PARTICLE_POOLS.speedLines) * Math.PI * 2 + (hash01(index, 7) - 0.5) * 0.5,
  phase: hash01(index, 8),
  thickness: 2 + Math.round(hash01(index, 9) * 3),
}));

type SpeedLinesProps = {
  events: BoardEvents | null;
  /** The board's side. */
  boardSize: number;
  /** The board's middle in the stage. */
  center: Point;
};

export const SpeedLines = memo(function SpeedLines({ events, boardSize, center }: SpeedLinesProps) {
  const progress = useSharedValue(1);

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      progress.set(1);
      return;
    }
    const solved = eventOf(moment, "solved");
    if (solved) progress.set(replay(solved.at, BRILLIANT_MS));
  });

  return (
    <>
      {LINES.map((line) => (
        <SpeedLine key={line.index} line={line} progress={progress} boardSize={boardSize} center={center} />
      ))}
    </>
  );
});

function SpeedLine({ line, progress, boardSize, center }: { line: (typeof LINES)[number]; progress: SharedValue<number>; boardSize: number; center: Point }) {
  const length = boardSize * 0.6;
  const { angle, phase, thickness } = line;
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Each line shoots out a few times over the scene, starting where the others are not.
    const run = (p * 2.5 + phase) % 1;
    const inner = boardSize * (0.42 + 0.5 * run);
    const x = center.x + Math.cos(angle) * inner;
    const y = center.y + Math.sin(angle) * inner;
    return {
      opacity: Math.sin(Math.PI * run) * envelope(p, 0.08, 0.75),
      transform: barTransform(x, y, x + Math.cos(angle), y + Math.sin(angle), length, thickness, 0.35 + 0.65 * (1 - run)),
    };
  });
  return <Animated.View style={[styles.line, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

const styles = StyleSheet.create({
  line: { position: "absolute", left: 0, top: 0, backgroundColor: puzzleColors.speedLine },
});
