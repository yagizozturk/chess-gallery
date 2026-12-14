import { useEffect } from "react";
import { type SharedValue, useAnimatedStyle, useSharedValue } from "react-native-reanimated";

import { type BoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { squareCenter, useMoments } from "@/features/puzzle/board/effects/layout";
import { after, chain, easeInOut, linear, to } from "@/features/puzzle/board/effects/motion";
import {
  CAMERA_HOLD_MS,
  CAMERA_IN_MS,
  CAMERA_MAX_SCALE,
  CAMERA_OUT_MS,
  SHAKE_MS,
  SHAKE_PX,
} from "@/features/puzzle/board/effects/timing";
import type { Orientation } from "@/features/puzzle/board/geometry";

// =================================================================================================
// The camera (specs/019-board-effects, FR-009): on every move the board leans toward where it happens,
// comes a little closer (at most 1.08) and goes back; a capture shakes it (FR-005). The board itself is
// what moves, with the touch view inside it, so a touch still lands on the square under the finger.
// =================================================================================================

/** How far the board leans toward a move at its edge, in degrees. */
const MAX_TILT = 4;
const PERSPECTIVE = 900;
/** How much of the way to the middle the move's spot comes, on top of staying put while the board grows. */
const PULL = 0.03;
/** The board comes closer for a player's move than for the other side's, and closer still for a capture or a check. */
const SCALE = {
  player: { plain: 1.05, strong: CAMERA_MAX_SCALE },
  opponent: { plain: 1.035, strong: 1.06 },
} as const;
const SETTLE_MS = 220;

export function useBoardCamera(events: BoardEvents | null, boardSize: number, orientation: Orientation) {
  const scale = useSharedValue(1);
  const panX = useSharedValue(0);
  const panY = useSharedValue(0);
  const tiltX = useSharedValue(0);
  const tiltY = useSharedValue(0);
  const shakeX = useSharedValue(0);
  const shakeY = useSharedValue(0);

  const settle = () => {
    for (const value of [panX, panY, tiltX, tiltY, shakeX, shakeY]) value.set(to(0, SETTLE_MS));
    scale.set(to(1, SETTLE_MS));
  };

  useMoments(events, (moment) => {
    if (eventOf(moment, "reset")) {
      settle();
      return;
    }

    const move = eventOf(moment, "move");
    if (move) {
      const squareSize = boardSize / 8;
      const half = boardSize / 2;
      const from = squareCenter(move.from, squareSize, orientation);
      const target = squareCenter(move.to, squareSize, orientation);
      // The spot to look at: mostly where the piece lands. Offsets from the board's middle.
      const dx = from.x * 0.3 + target.x * 0.7 - half;
      const dy = from.y * 0.3 + target.y * 0.7 - half;
      const strong = eventOf(moment, "capture") !== undefined || eventOf(moment, "check") !== undefined;
      const peak = SCALE[move.mover][strong ? "strong" : "plain"];
      // In as the piece starts, held a moment after it lands, then slowly back. Each value goes from
      // wherever it is, so a move that comes while the camera is still out never jumps.
      const start = Math.max(0, move.at - move.travelMs);
      const swing = (value: SharedValue<number>, toward: number, rest: number) =>
        value.set(chain(after(start, to(toward, CAMERA_IN_MS, easeInOut)), after(CAMERA_HOLD_MS, to(rest, CAMERA_OUT_MS, easeInOut))));
      swing(scale, peak, 1);
      // Growing around its middle would carry the spot outward: the pan keeps it put, and a bit more.
      swing(panX, -dx * (peak - 1 + PULL), 0);
      swing(panY, -dy * (peak - 1 + PULL), 0);
      // The side of the move comes toward the player.
      swing(tiltX, (dy / half) * MAX_TILT, 0);
      swing(tiltY, (-dx / half) * MAX_TILT, 0);
    }

    const capture = eventOf(moment, "capture");
    if (capture) {
      const px = capture.big ? SHAKE_PX + 1 : SHAKE_PX;
      shakeX.set(
        chain(
          after(capture.at, to(px, SHAKE_MS * 0.2, linear)),
          to(-px, SHAKE_MS * 0.3, linear),
          to(px * 0.5, SHAKE_MS * 0.25, linear),
          to(0, SHAKE_MS * 0.25, linear),
        ),
      );
      shakeY.set(chain(after(capture.at, to(-px * 0.6, SHAKE_MS * 0.3, linear)), to(px * 0.4, SHAKE_MS * 0.35, linear), to(0, SHAKE_MS * 0.35, linear)));
    }
  });

  // The effects turned off: back to the plain board. (settle only sets shared values: not a dependency.)
  useEffect(() => {
    if (!events) settle();
  }, [events]);

  return useAnimatedStyle(() => ({
    transform: [
      { perspective: PERSPECTIVE },
      { translateX: panX.get() + shakeX.get() },
      { translateY: panY.get() + shakeY.get() },
      { rotateX: `${tiltX.get()}deg` },
      { rotateY: `${tiltY.get()}deg` },
      { scale: scale.get() },
    ],
  }));
}
