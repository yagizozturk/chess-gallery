import type { BoardEvent } from "@/features/puzzle/board/effects/events";
import { REACTION_MS } from "@/features/puzzle/board/effects/timing";

// =================================================================================================
// Which haptic goes with which effect (specs/019-board-effects, FR-017). One haptic per instant: the
// strongest of the events that start then (a correct move that takes a queen with check is one hit).
// Pure: use-effect-haptics.ts plays them.
// =================================================================================================

export type HapticKind = "selection" | "light" | "medium" | "rigid" | "heavy" | "error" | "success";

const STRENGTH: Record<HapticKind, number> = { selection: 0, light: 1, medium: 2, rigid: 3, heavy: 4, error: 5, success: 6 };

export type TimedHaptic = { at: number; kind: HapticKind };

function hapticsOf(event: BoardEvent): TimedHaptic[] {
  switch (event.type) {
    case "correct":
      return [{ at: event.at, kind: "light" }];
    case "capture":
      return [{ at: event.at, kind: event.big ? "heavy" : "medium" }];
    case "check":
      return [{ at: event.at, kind: "rigid" }];
    case "wrong":
      return [{ at: event.at, kind: "error" }];
    case "theme":
      return [{ at: event.at, kind: "medium" }];
    case "solved":
      return [{ at: event.at, kind: "success" }];
    case "resign":
      // The bubble appears, then turns into "gg".
      return [
        { at: event.at, kind: "selection" },
        { at: event.at + REACTION_MS, kind: "selection" },
      ];
    case "move":
    case "pin":
    case "threat":
    case "reset":
      return [];
  }
}

/** The haptics of one moment, one per instant, in time order. */
export function hapticsFor(events: readonly BoardEvent[]): TimedHaptic[] {
  const strongest = new Map<number, HapticKind>();
  for (const { at, kind } of events.flatMap(hapticsOf)) {
    const current = strongest.get(at);
    if (!current || STRENGTH[kind] > STRENGTH[current]) strongest.set(at, kind);
  }
  return [...strongest].map(([at, kind]) => ({ at, kind })).sort((a, b) => a.at - b.at);
}
