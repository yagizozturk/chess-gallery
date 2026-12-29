import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// What the app remembers of a puzzle that is not solved yet (specs/035-title-bar), per player, on the
// device: a wrong move was made in it, hints were taken, or it was given up. The server remembers them
// too; this is for playing offline, where it cannot be asked, and for a report the connection lost.

export type PuzzleMemory = {
  mistake?: boolean;
  /** Given up: nothing more to earn or lose, whatever is played in it later. */
  lost?: boolean;
  /** Hints taken so far. */
  hints?: number;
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
    /** Solved: nothing to remember. */
    forget(userId: string | null, puzzleId: string) {
      if (!userId) return;
      const { [puzzleId]: gone, ...rest } = all(userId);
      if (gone) writeJson(kv(), key(userId), rest);
    },
  };
}

export const puzzleMemory = createPuzzleMemory(deviceStore);
