import { useSyncExternalStore } from "react";

// What the map shows when the player comes back from a solved puzzle: the tile whose cloth
// lifts, and the "new guess" notice. Set by the result screen's Continue, consumed by the map.
export type PendingReveal = { sectionId: string; tileIndex: number | null; guessUnlocked: boolean };

let pending: PendingReveal | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function setPendingReveal(next: PendingReveal | null) {
  pending = next;
  emit();
}

/** Takes the pending reveal (once). */
export function takePendingReveal(): PendingReveal | null {
  if (!pending) return null;
  const taken = pending;
  pending = null;
  emit();
  return taken;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function usePendingReveal(): PendingReveal | null {
  return useSyncExternalStore(subscribe, () => pending);
}
