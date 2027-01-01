import Lock from "lucide-react-native/icons/lock";
import { memo, useEffect, useRef, useState } from "react";
import { StyleSheet } from "react-native";
import Animated, { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";
import Svg, { Path } from "react-native-svg";

import { type BoardEvent, type BoardEventOf, eventOf, eventsOf } from "@/features/puzzle/board/effects/events";
import {
  arrowPath,
  barTransform,
  clamp01,
  easeOutCubic,
  type EffectLayerProps,
  envelope,
  knightCorner,
  type Point,
  squareCenter,
  useMoments,
  useTimers,
} from "@/features/puzzle/board/effects/layout";
import { after, linear, to } from "@/features/puzzle/board/effects/motion";
import { PIN_MS, THREAT_MS } from "@/features/puzzle/board/effects/timing";
import { boardColors } from "@/theme";

// =================================================================================================
// What a move does to the other side (specs/019-board-effects, FR-010, FR-011): a lock on a piece it
// pins with an orange line to the pinning piece; the square of a loose piece it attacks goes red, with an
// L from the knight that attacks it. Shown once after the move. A new move's marks replace the last ones.
// =================================================================================================

/** The marks of one kind from the latest moment that has any, until they have played. */
function useLatest<T extends "pin" | "threat">(events: EffectLayerProps["events"], type: T, ms: number) {
  const [items, setItems] = useState<{ id: number; event: BoardEventOf<T> }[]>([]);
  const timers = useTimers();
  const nextId = useRef(0);
  useMoments(events, (moment: readonly BoardEvent[]) => {
    if (eventOf(moment, "reset")) {
      timers.clear();
      setItems([]);
      return;
    }
    const found = eventsOf(moment, type);
    if (found.length === 0) return;
    const added = found.map((event) => ({ id: nextId.current++, event }));
    setItems(added);
    const ids = new Set(added.map(({ id }) => id));
    const last = Math.max(...found.map((event: BoardEvent) => event.at));
    timers.later(last + ms + 100, () => setItems((current) => current.filter(({ id }) => !ids.has(id))));
  });
  return items;
}

/** A 0 → 1 progress that starts `at` ms after the mark mounts. */
function useProgress(at: number, ms: number) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(after(at, to(1, ms, linear)));
  }, [at, ms, progress]);
  return progress;
}

// ---- Pins (over the pieces) ---------------------------------------------------------------------

export const PinMarks = memo(function PinMarks({ events, squareSize, orientation }: EffectLayerProps) {
  const pins = useLatest(events, "pin", PIN_MS);
  return (
    <>
      {pins.map(({ id, event }) => (
        <PinMark
          key={id}
          pinned={squareCenter(event.pinned, squareSize, orientation)}
          pinner={squareCenter(event.pinner, squareSize, orientation)}
          at={event.at}
          squareSize={squareSize}
        />
      ))}
    </>
  );
});

function PinMark({ pinned, pinner, at, squareSize }: { pinned: Point; pinner: Point; at: number; squareSize: number }) {
  const progress = useProgress(at, PIN_MS);
  const inset = squareSize * 0.3;
  const distance = Math.hypot(pinner.x - pinned.x, pinner.y - pinned.y) || 1;
  const ux = (pinner.x - pinned.x) / distance;
  const uy = (pinner.y - pinned.y) / distance;
  const length = Math.max(1, distance - 2 * inset);
  const start = { x: pinned.x + ux * inset, y: pinned.y + uy * inset };
  const badge = Math.round(squareSize * 0.58);

  return (
    <>
      <PinLine progress={progress} start={start} target={pinner} length={length} thickness={squareSize * 0.26} strength={0.35} />
      <PinLine progress={progress} start={start} target={pinner} length={length} thickness={squareSize * 0.09} strength={1} />
      <LockBadge progress={progress} center={{ x: pinned.x - squareSize * 0.27, y: pinned.y - squareSize * 0.27 }} size={badge} />
    </>
  );
}

function PinLine({
  progress,
  start,
  target,
  length,
  thickness,
  strength,
}: {
  progress: SharedValue<number>;
  start: Point;
  target: Point;
  length: number;
  thickness: number;
  strength: number;
}) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Drawn from the pinned piece to the one pinning it, held, faded.
    return {
      opacity: strength * envelope(p, 0.04, 0.7),
      transform: barTransform(start.x, start.y, target.x, target.y, length, thickness, easeOutCubic(p / 0.25)),
    };
  });
  return <Animated.View style={[styles.part, styles.pinLine, { width: length, height: thickness, borderRadius: thickness / 2 }, style]} />;
}

function LockBadge({ progress, center, size }: { progress: SharedValue<number>; center: Point; size: number }) {
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Snaps shut when the line arrives: a little too big, then its size.
    const shown = clamp01((p - 0.12) / 0.08);
    const scale = shown < 1 ? 1.3 * shown : 1.3 - 0.3 * clamp01((p - 0.2) / 0.08);
    return {
      opacity: p < 0.12 ? 0 : envelope(p, 0.14, 0.75),
      transform: [{ translateX: center.x - size / 2 }, { translateY: center.y - size / 2 }, { scale }],
    };
  });
  return (
    <Animated.View style={[styles.part, styles.lockBadge, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <Lock size={size * 0.62} strokeWidth={2.75} color={boardColors.pinIcon} />
    </Animated.View>
  );
}

// ---- Threats: the square under the pieces, the knight's L over them -----------------------------

export const ThreatSquares = memo(function ThreatSquares({ events, squareSize, orientation }: EffectLayerProps) {
  const threats = useLatest(events, "threat", THREAT_MS);
  return (
    <>
      {threats.map(({ id, event }) => (
        <ThreatSquare key={id} center={squareCenter(event.square, squareSize, orientation)} at={event.at} squareSize={squareSize} />
      ))}
    </>
  );
});

function ThreatSquare({ center, at, squareSize }: { center: Point; at: number; squareSize: number }) {
  const progress = useProgress(at, THREAT_MS);
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    // Two beats of red.
    const beat = 0.5 - 0.5 * Math.cos(p * Math.PI * 4);
    return { opacity: envelope(p, 0.08, 0.7) * (0.55 + 0.45 * beat) };
  });
  return (
    <Animated.View
      style={[
        styles.part,
        styles.threat,
        { left: center.x - squareSize / 2, top: center.y - squareSize / 2, width: squareSize, height: squareSize, borderRadius: squareSize * 0.12 },
        style,
      ]}
    />
  );
}

export const KnightArrows = memo(function KnightArrows({ events, squareSize, orientation }: EffectLayerProps) {
  const threats = useLatest(events, "threat", THREAT_MS);
  return (
    <>
      {threats.map(({ id, event }) =>
        event.knight ? (
          <KnightArrow
            key={id}
            knight={squareCenter(event.knight, squareSize, orientation)}
            target={squareCenter(event.square, squareSize, orientation)}
            at={event.at}
            squareSize={squareSize}
          />
        ) : null,
      )}
    </>
  );
});

function KnightArrow({ knight, target, at, squareSize }: { knight: Point; target: Point; at: number; squareSize: number }) {
  const progress = useProgress(at, THREAT_MS);
  const board = squareSize * 8;
  const { line, head } = arrowPath([knight, knightCorner(knight, target), target], {
    inset: squareSize * 0.28,
    tipInset: squareSize * 0.22,
    head: squareSize * 0.26,
  });
  const style = useAnimatedStyle(() => {
    const p = progress.get();
    if (p <= 0 || p >= 1) return { opacity: 0 };
    return { opacity: 0.9 * envelope(p, 0.1, 0.7) };
  });
  return (
    <Animated.View style={[styles.part, { width: board, height: board }, style]}>
      <Svg width={board} height={board}>
        <Path d={line} stroke={boardColors.threatArrow} strokeWidth={squareSize * 0.11} strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <Path d={head} stroke={boardColors.threatArrow} strokeWidth={squareSize * 0.04} strokeLinejoin="round" fill={boardColors.threatArrow} />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  part: { position: "absolute", left: 0, top: 0 },
  pinLine: { backgroundColor: boardColors.pinLine },
  lockBadge: { alignItems: "center", justifyContent: "center", backgroundColor: boardColors.pinBadge },
  threat: { backgroundColor: boardColors.threat },
});
