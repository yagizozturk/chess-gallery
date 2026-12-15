import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { boardThemes, type BoardTheme, type BoardThemeId } from "@/theme";

// The board's colours (specs/021-board-themes; Settings → Board colour), kept on the device.

const STORAGE_KEY = "settings.board-theme";
export const DEFAULT_BOARD_THEME: BoardThemeId = "lavender";

/** The theme with this id; the default one for an unknown or missing id (e.g. a theme that was removed). */
export function boardThemeFor(id: string | null | undefined): BoardTheme {
  return boardThemes.find((theme) => theme.id === id) ?? boardThemes.find((theme) => theme.id === DEFAULT_BOARD_THEME)!;
}

/** What the player picked; null until they do. */
let chosen: BoardTheme | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const current = () => chosen ?? boardThemeFor(DEFAULT_BOARD_THEME);

void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
  // A choice made while the stored one was loading wins.
  if (value !== null && chosen === null) {
    chosen = boardThemeFor(value);
    notify();
  }
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setBoardTheme(id: BoardThemeId) {
  chosen = boardThemeFor(id);
  notify();
  void AsyncStorage.setItem(STORAGE_KEY, id);
}

export function useBoardTheme(): BoardTheme {
  return useSyncExternalStore(subscribe, current);
}
