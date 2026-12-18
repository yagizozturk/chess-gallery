import AsyncStorage from "@react-native-async-storage/async-storage";
import { useSyncExternalStore } from "react";

import { pieceSets, type PieceSet, type PieceSetId } from "@/features/puzzle/board/piece-sets";

// The board's pieces (specs/028-piece-sets; Settings → Board → Pieces), kept on the device.

const STORAGE_KEY = "settings.piece-set";
export const DEFAULT_PIECE_SET: PieceSetId = "leonardoDaVinci";

/** The set with this id; the default one for an unknown or missing id (e.g. a set that was removed). */
export function pieceSetFor(id: string | null | undefined): PieceSet {
  return pieceSets.find((set) => set.id === id) ?? pieceSets.find((set) => set.id === DEFAULT_PIECE_SET)!;
}

/** What the player picked; null until they do. */
let chosen: PieceSet | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());
const current = () => chosen ?? pieceSetFor(DEFAULT_PIECE_SET);

void AsyncStorage.getItem(STORAGE_KEY).then((value) => {
  // A choice made while the stored one was loading wins.
  if (value !== null && chosen === null) {
    chosen = pieceSetFor(value);
    notify();
  }
});

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setPieceSet(id: PieceSetId) {
  chosen = pieceSetFor(id);
  notify();
  void AsyncStorage.setItem(STORAGE_KEY, id);
}

export function usePieceSet(): PieceSet {
  return useSyncExternalStore(subscribe, current);
}
