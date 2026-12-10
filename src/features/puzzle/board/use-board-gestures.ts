import { useCallback, useMemo } from "react";
import { useCompetingGestures, usePanGesture, useTapGesture } from "react-native-gesture-handler";
import { Easing, type SharedValue, useSharedValue, withTiming } from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

import { type Cell, cellAt } from "@/features/puzzle/board/geometry";

// =================================================================================================
// Touch on the board: one Pan and one Tap (Gesture Handler 3 hooks) over the whole board.
// The worklets only move the dragged piece. What a touch means is decided on the JS thread: both
// gestures report through release(), the single place that crosses over (scheduleOnRN), once per touch.
// =================================================================================================

/** How a touch ended, in points from the board's top left corner. May lie outside the board. */
export type BoardRelease = {
  kind: "tap" | "drag";
  startX: number;
  startY: number;
  x: number;
  y: number;
  /** The system took the touch away (a call, the board switched off mid-drag). */
  canceled: boolean;
};

/** The piece being dragged, for the piece views. */
export type BoardDrag = {
  /** column + 8 * row of the square the drag started on; NO_DRAG when nothing is dragged. */
  cell: SharedValue<number>;
  /** Centre of the dragged piece. */
  x: SharedValue<number>;
  y: SharedValue<number>;
  scale: SharedValue<number>;
};

export const NO_DRAG = -1;

/** A finger that moves less than this taps; more drags. The same limit, so every touch is one or the other. */
const DRAG_DISTANCE = 5;
/** A finger held still and lifted is a tap too, however long it took. */
const TAP_MAX_MS = 60_000;
const DRAG_SCALE = 1.3;
const RETURN = { duration: 180, easing: Easing.out(Easing.cubic) };

export function useBoardGestures({
  boardSize,
  enabled,
  onRelease,
}: {
  boardSize: number;
  enabled: boolean;
  /** Keep it stable (useCallback): a new one re-registers the gestures. */
  onRelease: (release: BoardRelease) => void;
}) {
  const cell = useSharedValue(NO_DRAG);
  const x = useSharedValue(0);
  const y = useSharedValue(0);
  const scale = useSharedValue(1);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);

  const release = useCallback(
    (event: BoardRelease) => {
      "worklet";
      scheduleOnRN(onRelease, event);
    },
    [onRelease],
  );

  const pan = usePanGesture({
    enabled,
    minDistance: DRAG_DISTANCE,
    maxPointers: 1,
    onBegin: (event) => {
      "worklet";
      // Where the finger came down: on a fast flick the gesture activates squares away from here.
      startX.set(event.x);
      startY.set(event.y);
    },
    onActivate: (event) => {
      "worklet";
      const start = cellAt(startX.get(), startY.get(), boardSize);
      x.set(event.x);
      y.set(event.y);
      scale.set(withTiming(DRAG_SCALE, { duration: 90 }));
      cell.set(start.column + 8 * start.row);
    },
    onUpdate: (event) => {
      "worklet";
      x.set(event.x);
      y.set(event.y);
    },
    onDeactivate: (event) => {
      "worklet";
      release({ kind: "drag", startX: startX.get(), startY: startY.get(), x: event.x, y: event.y, canceled: event.canceled });
    },
  });

  const tap = useTapGesture({
    enabled,
    maxDistance: DRAG_DISTANCE,
    maxDuration: TAP_MAX_MS,
    onActivate: (event) => {
      "worklet";
      release({ kind: "tap", startX: event.x, startY: event.y, x: event.x, y: event.y, canceled: false });
    },
  });

  const gesture = useCompetingGestures(pan, tap);

  /** The dragged piece glides back to its square. */
  const sendHome = useCallback(
    ({ column, row }: Cell) => {
      const squareSize = boardSize / 8;
      scale.set(withTiming(1, RETURN));
      x.set(withTiming((column + 0.5) * squareSize, RETURN));
      y.set(
        withTiming((row + 0.5) * squareSize, RETURN, (finished) => {
          "worklet";
          if (finished) cell.set(NO_DRAG);
        }),
      );
    },
    [boardSize, cell, scale, x, y],
  );

  /** The dragged piece belongs to its square again (it has been given a new one). */
  const endDrag = useCallback(() => cell.set(NO_DRAG), [cell]);

  const drag: BoardDrag = useMemo(() => ({ cell, x, y, scale }), [cell, scale, x, y]);

  return { gesture, drag, sendHome, endDrag };
}
