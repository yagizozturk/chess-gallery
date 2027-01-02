import type { Color, PieceSymbol, Square } from "chess.js";

// =================================================================================================
// The one stream every board effect listens to (specs/019-board-effects, FR-001). The puzzle player
// publishes what happens, a moment at a time: all events of one moment in one array (a move, the
// piece it takes, the check it gives, the verdict on it). The effect layers, the camera and the
// haptics only listen. Plain data, so the player and the tests use it without the animation library.
// =================================================================================================

/** Who moved. */
export type Mover = "player" | "opponent";

/** The big titles of a move. The puzzle's own theme has none: it would give the answer away (specs/040-puzzle-screen-polish). */
export type ThemeLabel = "mate";

/**
 * Something that happens on the board. `at`: ms from publishing until the effect starts, which is when
 * the piece reaches its square: 0 for a piece the player dropped there, the slide for a piece the player
 * tapped there and for the other side's moves.
 */
export type BoardEvent =
  /** A piece moves. Its trail runs from `at - travelMs` to `at`. */
  | { type: "move"; mover: Mover; from: Square; to: Square; piece: PieceSymbol; color: Color; travelMs: number; at: number }
  /** A piece is taken on `square` (not the move's target for en passant). `big`: the player took a queen or rook. */
  | { type: "capture"; mover: Mover; square: Square; piece: PieceSymbol; color: Color; value: number; big: boolean; at: number }
  /** The move gives check from every square of `attackers`. */
  | { type: "check"; king: Square; attackers: Square[]; mate: boolean; at: number }
  /** The move pins the piece on `pinned` to its king. */
  | { type: "pin"; pinned: Square; pinner: Square; king: Square; at: number }
  /** The move attacks the unprotected piece on `square`; `knight`: a knight among the new attackers. */
  | { type: "threat"; square: Square; knight: Square | null; at: number }
  /** The player's move was right. `combo`: right moves in a row; `critical`: not the last one. */
  | { type: "correct"; square: Square; combo: number; critical: boolean; at: number }
  /** The player's move was wrong; it is taken back. */
  | { type: "wrong"; square: Square; at: number }
  /** The moment of a title. */
  | { type: "theme"; label: ThemeLabel; at: number }
  /** The move solves the puzzle. `notation`: "25. Bf6!!". */
  | { type: "solved"; square: Square; notation: string; at: number }
  /** The other side gives up next to its king; `reaction`: which line it says before "gg" (0 to RESIGN_LINES - 1). */
  | { type: "resign"; king: Square; reaction: number; at: number }
  /** The puzzle starts over, or its celebration is skipped: everything on screen goes. */
  | { type: "reset"; at: number };

/** How many lines the other side has to say when it gives up (puzzle.effects.reactions in the translations). */
export const RESIGN_LINES = 5;

export type BoardEventType = BoardEvent["type"];
export type BoardEventOf<T extends BoardEventType> = Extract<BoardEvent, { type: T }>;

export type BoardEventListener = (events: readonly BoardEvent[]) => void;

export type BoardEvents = {
  /** Publishes one moment. An empty moment is not published. */
  emit: (events: readonly BoardEvent[]) => void;
  /** Listens until the returned function is called. */
  subscribe: (listener: BoardEventListener) => () => void;
};

export function createBoardEvents(): BoardEvents {
  const listeners = new Set<BoardEventListener>();
  return {
    emit(events) {
      if (events.length === 0) return;
      // Who hears a moment is fixed when it is published: a listener that joins during it waits for
      // the next one, one that leaves during it is not called.
      for (const listener of [...listeners]) {
        if (!listeners.has(listener)) continue;
        try {
          listener(events);
        } catch (error) {
          // An effect must never break the game that published the moment.
          console.error("Board effect failed", error);
        }
      }
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/** The events of one type in a moment. */
export function eventsOf<T extends BoardEventType>(events: readonly BoardEvent[], type: T): BoardEventOf<T>[] {
  return events.filter((event): event is BoardEventOf<T> => event.type === type);
}

/** The first event of one type in a moment. */
export function eventOf<T extends BoardEventType>(events: readonly BoardEvent[], type: T): BoardEventOf<T> | undefined {
  return events.find((event): event is BoardEventOf<T> => event.type === type);
}
