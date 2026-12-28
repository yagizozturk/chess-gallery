import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// What the app remembers of a puzzle that is not solved yet (specs/035-title-bar), per player, on the
// device: a wrong move was made in it, or it was given up. The server remembers both too; this is for
// playing offline, where it cannot be asked, and for a report the connection lost.

export type PuzzleMemory = "mistake" | "lost";

export function createPuzzleMemory(kv: () => KeyValueStore) {
  const key = (userId: string) => `puzzle.memory.${userId}`;
  const all = (userId: string) => readJson<Record<string, PuzzleMemory>>(kv(), key(userId)) ?? {};
  return {
    get: (userId: string | null, puzzleId: string): PuzzleMemory | null => (userId ? (all(userId)[puzzleId] ?? null) : null),
    /** A given-up puzzle stays "lost" whatever is played in it later. */
    note(userId: string | null, puzzleId: string, what: PuzzleMemory) {
      if (!userId) return;
      const memory = all(userId);
      if (memory[puzzleId] === "lost" || memory[puzzleId] === what) return;
      writeJson(kv(), key(userId), { ...memory, [puzzleId]: what });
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
