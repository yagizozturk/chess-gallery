import type { MoreHints } from "@/features/puzzle/engine/puzzle-engine";
import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// What the app remembers of a puzzle that is not solved yet (specs/035-title-bar), per player, on the
// device: a wrong move was made in it, hints were taken, or it was given up. The server remembers them
// too; this is for playing offline, where it cannot be asked, and for a report the connection lost.
// Only here (specs/040-puzzle-screen-polish): that the player has touched it at all, and the hints beyond the
// puzzle's own two.

export type PuzzleMemory = {
  mistake?: boolean;
  /** Given up: nothing more to earn or lose, whatever is played in it later. */
  lost?: boolean;
  /** Hints taken so far, of the puzzle's own two. */
  hints?: number;
  /** A move was made, or a hint taken, in an attempt that has not ended. */
  touched?: boolean;
  /** Hints given beyond those two; the last word counts. */
  more?: MoreHints;
};

/** The first builds kept one word per puzzle. */
type Kept = PuzzleMemory | "mistake" | "lost";

const read = (kept: Kept | undefined): PuzzleMemory => (typeof kept === "string" ? { [kept]: true } : (kept ?? {}));

export function createPuzzleMemory(kv: () => KeyValueStore) {
  const key = (userId: string) => `puzzle.memory.${userId}`;
  const all = (userId: string) => readJson<Record<string, Kept>>(kv(), key(userId)) ?? {};
  return {
    get: (userId: string | null, puzzleId: string): PuzzleMemory => (userId ? read(all(userId)[puzzleId]) : {}),
    /** Adds to what is remembered. */
    note(userId: string | null, puzzleId: string, what: PuzzleMemory) {
      if (!userId) return;
      const memory = all(userId);
      const before = read(memory[puzzleId]);
      const hints = Math.max(before.hints ?? 0, what.hints ?? 0);
      writeJson(kv(), key(userId), { ...memory, [puzzleId]: { ...before, ...what, ...(hints > 0 ? { hints } : null) } });
    },
    /** The attempt ended unsolved. `lost`: the puzzle was still open, and is spent now. The next visit starts untouched. */
    gaveUp(userId: string | null, puzzleId: string, lost: boolean) {
      if (!userId) return;
      const memory = all(userId);
      if (!lost && !memory[puzzleId]) return;
      const { touched: _touched, more: _more, ...rest } = read(memory[puzzleId]);
      writeJson(kv(), key(userId), { ...memory, [puzzleId]: { ...rest, ...(lost ? { lost } : null) } });
    },
    /** Solved: nothing to remember. */
    forget(userId: string | null, puzzleId: string) {
      if (!userId) return;
      const { [puzzleId]: gone, ...rest } = all(userId);
      if (gone) writeJson(kv(), key(userId), rest);
    },
  };
}

export const puzzleMemory = createPuzzleMemory(deviceStore);
