import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

// Board sounds on/off, kept on the device (Settings → Sounds). On by default.
const STORAGE_KEY = "settings.sound-enabled";

let enabled = true;
const listeners = new Set<() => void>();

void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
  if (value === null) return;
  enabled = value === "1";
  listeners.forEach((listener) => listener());
});

export function setSoundEnabled(next: boolean) {
  enabled = next;
  listeners.forEach((listener) => listener());
  void AsyncStorage.setItem(STORAGE_KEY, next ? "1" : "0");
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useSoundEnabled(): boolean {
  return useSyncExternalStore(subscribe, () => enabled);
}
