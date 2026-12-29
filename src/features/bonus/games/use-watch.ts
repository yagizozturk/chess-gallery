import { type RefObject, useState } from "react";

import { shownAt, type Timeline } from "@/features/bonus/games/timeline";
import { useBoardScript, wait } from "@/features/bonus/games/use-board-script";
import { WATCH_END_MS, WATCH_LEAD_MS, watchMoveMs } from "@/features/bonus/games/watch-pace";
import type { GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";

type WatchOptions = {
  boardRef: RefObject<GalleryBoardHandle | null>;
  /** A move starts on the board: `ply` moves came before it. */
  onMove: (ply: number) => void;
};

/** A game that plays by itself on the board, quickly, and stops at its latest position (specs/036-bonus-games). */
export function useWatch({ boardRef, onMove }: WatchOptions) {
  const script = useBoardScript();
  const [watching, setWatching] = useState(false);

  const start = ({ moves }: Timeline) => {
    setWatching(true);
    script.start(async (step) => {
      // By the clock, not by the slides: a slow moment is caught up, and the whole stays within its time.
      const first = Date.now() + WATCH_LEAD_MS;
      const pace = watchMoveMs(moves.length);
      for (const [ply, move] of moves.entries()) {
        await step(wait(Math.max(0, first + ply * pace - Date.now())));
        void boardRef.current?.playMove(move);
        onMove(ply);
      }
      await step(wait(WATCH_END_MS));
      setWatching(false);
    });
  };

  /** Straight to the latest position. */
  const skip = (timeline: Timeline) => {
    script.stop();
    const { fen, lastMove } = shownAt(timeline, timeline.moves.length);
    boardRef.current?.reset(fen, { lastMove });
    setWatching(false);
  };

  return { watching, start, skip };
}
