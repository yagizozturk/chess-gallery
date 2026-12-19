import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/** A switch's value until the player sets it, when it can change on its own (e.g. a system setting). */
export type SwitchDefault = {
  get: () => boolean;
  subscribe: (listener: () => void) => () => void;
};

/**
 * An on/off setting kept on the device. Until the player sets it, it follows `fallback`: on by default,
 * or a value from outside that may change (the board effects follow the system's Reduce Motion).
 */
export function createSwitchSetting(storageKey: string, fallback: boolean | SwitchDefault = true) {
  /** What the player set; null until they do. */
  let chosen: boolean | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());
  const current = () => chosen ?? (typeof fallback === "boolean" ? fallback : fallback.get());

  if (typeof fallback !== "boolean") {
    fallback.subscribe(() => {
      if (chosen === null) notify();
    });
  }

  const loaded = AsyncStorage.getItem(storageKey).then(
    (value) => {
      // A choice made while the stored one was loading wins.
      if (value !== null && chosen === null) {
        chosen = value === "1";
        notify();
      }
    },
    () => undefined,
  );

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    set(next: boolean) {
      chosen = next;
      notify();
      void AsyncStorage.setItem(storageKey, next ? "1" : "0");
    },
    /** The value now, outside React (a sound that plays on a tap). */
    get: current,
    /** Settles once the stored value has been read (or could not be): until then `get` is the fallback. */
    loaded,
    subscribe,
    use: (): boolean => useSyncExternalStore(subscribe, current),
  };
}
