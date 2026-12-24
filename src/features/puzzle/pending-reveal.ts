import { useSyncExternalStore } from "react";

// What the map shows when the player comes back from a solved puzzle: the solved step ticked, the next one
// lighting up, the tile whose cloth lifts (and, at the 4th, the guess notice). Set by the result screen's
// Continue, consumed by the map.
export type PendingReveal = { sectionId: string; chapterId: string; tileIndex: number };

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
