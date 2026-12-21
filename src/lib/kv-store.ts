// Synchronous key-value storage on the device (MMKV), for what offline play keeps across launches: the
// pack, the attempts waiting for the sync, queued analytics, Lottie files and the React Query cache
// (specs/030-offline-play). MMKV is loaded on first use; under Jest the store is in memory.

export type KeyValueStore = {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
  remove(key: string): void;
};

/** A store kept in memory only (tests). */
export function createMemoryStore(): KeyValueStore & { keys(): string[] } {
  const values = new Map<string, string>();
  return {
    getString: (key) => values.get(key),
    set: (key, value) => void values.set(key, value),
    remove: (key) => void values.delete(key),
    keys: () => [...values.keys()],
  };
}

let device: KeyValueStore | null = null;

/** The app's store on the device, opened on first use. */
export function deviceStore(): KeyValueStore {
  if (!device) {
    if (process.env.JEST_WORKER_ID) {
      device = createMemoryStore();
      return device;
    }
    const { createMMKV } = require("react-native-mmkv") as typeof import("react-native-mmkv");
    const mmkv = createMMKV({ id: "chess-gallery" });
    device = {
      getString: (key) => mmkv.getString(key),
      set: (key, value) => mmkv.set(key, value),
      remove: (key) => void mmkv.remove(key),
    };
  }
  return device;
}

/** JSON in a store: undefined when missing or unreadable. */
export function readJson<T>(store: KeyValueStore, key: string): T | undefined {
  const text = store.getString(key);
  if (text === undefined) return undefined;
  try {
    return JSON.parse(text) as T;
  } catch {
    return undefined;
  }
}

export function writeJson(store: KeyValueStore, key: string, value: unknown): void {
  store.set(key, JSON.stringify(value));
}
