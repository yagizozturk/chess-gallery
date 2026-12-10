import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

/** An on/off setting kept on the device. On until the player turns it off. */
export function createSwitchSetting(storageKey: string) {
  let enabled = true;
  const listeners = new Set<() => void>();
  const apply = (next: boolean) => {
    enabled = next;
    listeners.forEach((listener) => listener());
  };

  void AsyncStorage.getItem(storageKey).then((value) => {
    if (value !== null) apply(value === "1");
  });

  function subscribe(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }

  return {
    set(next: boolean) {
      apply(next);
      void AsyncStorage.setItem(storageKey, next ? "1" : "0");
    },
    use: (): boolean => useSyncExternalStore(subscribe, () => enabled),
  };
}
