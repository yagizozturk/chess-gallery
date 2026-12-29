import { type RefObject, useEffect, useState } from "react";

import { shownAt, type Timeline } from "@/features/bonus/games/timeline";
import { useBoardScript, type Step, wait } from "@/features/bonus/games/use-board-script";
import { WATCH_END_MS, WATCH_LEAD_MS, watchMoveMs } from "@/features/bonus/games/watch-pace";
import type { GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";

/** pause: the last position, for a moment. Other buttons come then, and a tap meant for Skip must not press them. */
export type WatchPhase = "moves" | "pause" | "over";

type WatchOptions = {
  boardRef: RefObject<GalleryBoardHandle | null>;
  /** false: watched before, the board stands at the latest position. */
  needed: boolean;
  /** A move starts on the board: `ply` moves came before it. */
  onMove: (ply: number) => void;
};

/** A game that plays by itself on the board, quickly, and stops at its latest position (specs/036-bonus-games). */
export function useWatch(game: Timeline, { boardRef, needed, onMove }: WatchOptions) {
  const script = useBoardScript();
  const [phase, setPhase] = useState<WatchPhase>(needed ? "moves" : "over");

  const pause = async (step: Step) => {
    setPhase("pause");
    await step(wait(WATCH_END_MS));
    setPhase("over");
  };
  const showLatest = () => {
    const { fen, lastMove } = shownAt(game, game.moves.length);
    boardRef.current?.reset(fen, { lastMove });
  };

  useEffect(() => {
    if (!needed) {
      showLatest();
      return;
    }
    script.start(async (step) => {
      // By the clock, not by the slides: a slow moment is caught up, and the whole stays within its time.
      const first = Date.now() + WATCH_LEAD_MS;
      const pace = watchMoveMs(game.moves.length);
      for (const [ply, move] of game.moves.entries()) {
        await step(wait(Math.max(0, first + ply * pace - Date.now())));
        void boardRef.current?.playMove(move);
        onMove(ply);
      }
      await pause(step);
    });
    // Once, when the game opens.
  }, []);

  return {
    phase,
    /** Straight to the latest position. */
    skip: () => {
      showLatest();
      script.start(pause);
    },
  };
}
