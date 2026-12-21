import { useSyncExternalStore } from "react";

import type { OfflinePack, QueuedAttempt } from "@/features/offline/types";
import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// The pack and the queue of offline attempts, per player, kept on the device (MMKV): they survive the
// app being closed (specs/030-offline-play). Another player on the device has their own; the store
// follows the signed-in player (setUser, from the auth provider).

export type OfflineState = {
  userId: string | null;
  pack: OfflinePack | null;
  queue: QueuedAttempt[];
  /** Steps refused at the sync as played on another device, not told yet. */
  playedElsewhere: number;
};

const EMPTY: OfflineState = {
  userId: null,
  pack: null,
  queue: [],
  playedElsewhere: 0,
};

export function createOfflineStore(kv: KeyValueStore) {
  let state: OfflineState = EMPTY;
  const listeners = new Set<() => void>();
  const keys = (userId: string) => ({
    pack: `offline.pack.${userId}`,
    queue: `offline.queue.${userId}`,
    notices: `offline.notices.${userId}`,
  });

  const emit = () => listeners.forEach((listener) => listener());
  const update = (next: Partial<OfflineState>) => {
    state = { ...state, ...next };
    emit();
  };

  return {
    get: (): OfflineState => state,
    subscribe(listener: () => void): () => void {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    /** The signed-in player (null: nobody): their pack and queue are read from the device. */
    setUser(userId: string | null) {
      if (userId === state.userId) return;
      if (!userId) {
        update(EMPTY);
        return;
      }
      const k = keys(userId);
      update({
        userId,
        pack: readJson<OfflinePack>(kv, k.pack) ?? null,
        queue: readJson<QueuedAttempt[]>(kv, k.queue) ?? [],
        playedElsewhere: readJson<number>(kv, k.notices) ?? 0,
      });
    },

    setPack(pack: OfflinePack | null) {
      if (!state.userId) return;
      const key = keys(state.userId).pack;
      if (pack) writeJson(kv, key, pack);
      else kv.remove(key);
      update({ pack });
    },

    /** Adds an attempt at the end (written before the state changes: a crash right after keeps it). */
    enqueue(attempt: QueuedAttempt) {
      if (!state.userId) return;
      if (state.queue.some((queued) => queued.clientAttemptId === attempt.clientAttemptId)) return;
      const queue = [...state.queue, attempt];
      writeJson(kv, keys(state.userId).queue, queue);
      update({ queue });
    },

    /** Takes the attempts the sync is done with out of the queue. */
    remove(clientAttemptIds: string[]) {
      if (!state.userId || clientAttemptIds.length === 0) return;
      const gone = new Set(clientAttemptIds);
      const queue = state.queue.filter((attempt) => !gone.has(attempt.clientAttemptId));
      writeJson(kv, keys(state.userId).queue, queue);
      update({ queue });
    },

    addPlayedElsewhere(count: number) {
      if (!state.userId || count <= 0) return;
      const playedElsewhere = state.playedElsewhere + count;
      writeJson(kv, keys(state.userId).notices, playedElsewhere);
      update({ playedElsewhere });
    },

    /** The notices to show now (then cleared). */
    takePlayedElsewhere(): number {
      if (!state.userId || state.playedElsewhere === 0) return 0;
      const count = state.playedElsewhere;
      kv.remove(keys(state.userId).notices);
      update({ playedElsewhere: 0 });
      return count;
    },
  };
}

export type OfflineStore = ReturnType<typeof createOfflineStore>;

let instance: OfflineStore | null = null;

/** The app's store, on the device. */
export function offlineStore(): OfflineStore {
  instance ??= createOfflineStore(deviceStore());
  return instance;
}

export function useOfflineState(): OfflineState {
  const store = offlineStore();
  return useSyncExternalStore(store.subscribe, store.get);
}
