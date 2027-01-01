import { useEffect, useState } from "react";

import type { JourneySection } from "@/api/types";
import { newTiles, tileSeen, useTilesSeen } from "@/features/map/tile-seen";

/** The map in front again, the card keeps its old look this long: the puzzle's screen slides away meanwhile. */
export const REVEAL_HOLD_MS = 450;

export type CardReveal = {
  /** New tiles wait to be shown: the card still draws them covered. */
  waiting: readonly number[];
  /** The tiles whose cloths lift now (or have just lifted), together. */
  lifting: readonly number[];
};

const NONE: readonly number[] = [];

/**
 * The tiles opened since the card last showed this section (specs/039-collapsing-section-card): covered until
 * the map is calm, then opened together, once. They are written down as they start to open.
 */
export function useCardReveal(userId: string | null, section: JourneySection, calm: boolean): CardReveal {
  const [lifting, setLifting] = useState(NONE);
  const waiting = newTiles(useTilesSeen(userId), section);
  const due = calm && waiting.length > 0;

  useEffect(() => {
    if (!due || !userId) return;
    const timer = setTimeout(() => {
      setLifting(newTiles(tileSeen.get(userId), section));
      tileSeen.shown(userId, section);
    }, REVEAL_HOLD_MS);
    return () => clearTimeout(timer);
  }, [due, userId, section]);

  return { waiting, lifting };
}
