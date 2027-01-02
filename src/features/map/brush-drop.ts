import { useEffect, useState, useSyncExternalStore } from "react";
import { useReducedMotion } from "react-native-reanimated";

// The brushes a given-up puzzle took (specs/041-result-polish). No result screen says it, so the map's own
// number does: it keeps what the player had until the map is in front again, then counts down to the new
// total. Offline the loss is known after the sync: the number goes down then.

/** What the player had when they gave up. */
type Drop = { userId: string; from: number };

let waiting: Drop | null = null;
const listeners = new Set<() => void>();

function set(next: Drop | null) {
  waiting = next;
  listeners.forEach((listener) => listener());
}

/** A puzzle given up has taken brushes, or will once it is synced. */
export function expectBrushDrop(userId: string, from: number): void {
  // Given up twice before the map could count: from the higher one.
  if (waiting?.userId !== userId || from > waiting.from) set({ userId, from });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The puzzle screen slides away first, and the old number is seen for a moment. */
export const DROP_WAIT_MS = 800;
export const DROP_MS = 700;
const FRAME_MS = 40;

/** The number on the map: the total, or on its way down to it. */
export function useBrushCount(total: number, userId: string | null, inFront: boolean): number {
  const still = useReducedMotion();
  const drop = useSyncExternalStore(subscribe, () => waiting);
  const from = drop && drop.userId === userId ? drop.from : null;
  const [shown, setShown] = useState<number | null>(null);

  useEffect(() => {
    // The same total: the loss is not in yet.
    if (from === null || total === from) return;
    // More than before (solved since then, or synced with what was earned), or nothing may move.
    if (total > from || still) {
      set(null);
      return;
    }
    if (!inFront) return;
    let frames = 0;
    let ticker: ReturnType<typeof setInterval> | undefined;
    const count = () => {
      frames += 1;
      const done = Math.min(1, (frames * FRAME_MS) / DROP_MS);
      if (done < 1) setShown(Math.round(from + (total - from) * (1 - (1 - done) ** 2)));
      else set(null);
    };
    const start = setTimeout(() => (ticker = setInterval(count, FRAME_MS)), DROP_WAIT_MS);
    return () => {
      clearTimeout(start);
      clearInterval(ticker);
      setShown(null);
    };
  }, [from, total, still, inFront]);

  return from === null || total >= from || still ? total : (shown ?? from);
}
