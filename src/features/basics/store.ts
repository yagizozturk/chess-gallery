import { useSyncExternalStore } from "react";

import { LESSONS } from "@/features/basics/lessons";
import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// How far the player is in "Learn the Basics" (specs/038-learn-the-basics), kept on the phone (MMKV) per
// player, so the lessons need no connection and go on where they stopped. The server only hears how they
// ended (basics-sync.tsx). Every change is written before the screens hear of it: an app killed right
// after a lesson keeps it.

/** How the lessons ended. Finished wins over skipped, here as on the server (record_basics). */
export type BasicsOutcome = "finished" | "skipped";

export type BasicsProgress = {
  /** Lessons done. */
  done: readonly string[];
  /** The first lesson has been opened: told to the analytics once. */
  started: boolean;
  /** null while the lessons go on. */
  outcome: BasicsOutcome | null;
  /** The server knows the outcome. */
  sent: boolean;
};

const NEW: BasicsProgress = { done: [], started: false, outcome: null, sent: false };

export function createBasicsStore(kv: KeyValueStore) {
  const known = new Map<string, BasicsProgress | null>();
  const listeners = new Set<() => void>();
  const keyOf = (userId: string) => `basics.${userId}`;
  const emit = () => listeners.forEach((listener) => listener());

  /** null: this phone has nothing of this player. The same object until it changes. */
  const get = (userId: string): BasicsProgress | null => {
    if (!known.has(userId)) known.set(userId, readJson<BasicsProgress>(kv, keyOf(userId)) ?? null);
    return known.get(userId) ?? null;
  };
  const change = (userId: string, next: Partial<BasicsProgress>) => {
    const progress = { ...(get(userId) ?? NEW), ...next };
    writeJson(kv, keyOf(userId), progress);
    known.set(userId, progress);
    emit();
  };

  return {
    get,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    /** "New to chess" was chosen: the section is this player's from now on. */
    choose(userId: string) {
      if (!get(userId)) change(userId, {});
    },

    /** A lesson is on the board. True the first time ever. */
    start(userId: string): boolean {
      if (get(userId)?.started) return false;
      change(userId, { started: true });
      return true;
    },

    /** A lesson was solved. True the first time; the last one finishes the section. */
    complete(userId: string, lessonId: string): boolean {
      const before = get(userId)?.done ?? [];
      if (before.includes(lessonId)) return false;
      const done = [...before, lessonId];
      const finished = LESSONS.every(({ id }) => done.includes(id));
      change(userId, finished ? { done, outcome: "finished", sent: false } : { done });
      return true;
    },

    /** "I already know this". Nothing to undo once they are finished. */
    skip(userId: string) {
      if (get(userId)?.outcome !== "finished") change(userId, { outcome: "skipped", sent: false });
    },

    /** The server has this outcome. */
    markSent(userId: string, outcome: BasicsOutcome) {
      if (get(userId)?.outcome === outcome) change(userId, { sent: true });
    },

    /** The account is gone. */
    forget(userId: string) {
      kv.remove(keyOf(userId));
      known.set(userId, null);
      emit();
    },
  };
}

export type BasicsStore = ReturnType<typeof createBasicsStore>;

let instance: BasicsStore | null = null;

/** The app's store, on the device. */
export function basicsStore(): BasicsStore {
  instance ??= createBasicsStore(deviceStore());
  return instance;
}

export function useBasicsProgress(userId: string | null): BasicsProgress | null {
  return useSyncExternalStore(basicsStore().subscribe, () => (userId ? basicsStore().get(userId) : null));
}
