import { describeMove, type MoveFacts, PIECE_VALUES } from "@/features/puzzle/board/effects/analysis";
import { nextCombo } from "@/features/puzzle/board/effects/combo";
import { type BoardEvent, type BoardEvents, type Mover, RESIGN_LINES, type ThemeLabel } from "@/features/puzzle/board/effects/events";
import { type Tactics, tacticsOf } from "@/features/puzzle/board/effects/tactics";
import { BRILLIANT_MS, LAND_AFTER_SLIDE_MS, MARK_POOLS } from "@/features/puzzle/board/effects/timing";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import type { Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// Turns the moments of a puzzle into board events (specs/019-board-effects). The puzzle player calls
// it where it decides (setup move, verdict on a move, reply, start over); this file decides what each
// moment shows. Keeps what the events need across moves: the combo and whether the theme's label has
// been shown. No UI and no animation here.
// =================================================================================================

export type PuzzleEffects = {
  /** The other side's move (the setup move, a reply), about to slide from its square. */
  opponentMove: (fenBefore: string, uci: Uci) => void;
  /** A right move of the player; `solved` when it ends the puzzle. */
  playerMove: (move: BoardMove, solved: boolean) => void;
  /** A wrong move of the player, taken back right after: none of its captures or checks count. */
  wrongMove: (move: BoardMove) => void;
  /** The puzzle starts over, or its celebration is skipped: whatever is on screen goes. */
  reset: () => void;
};

export type PuzzleEffectsOptions = {
  /** The puzzle's theme (start_puzzle_attempt's theme_slug). */
  theme?: string | null;
  /** Picks what the other side says when it gives up; tests fix it. */
  random?: () => number;
};

type PatternLabel = Exclude<ThemeLabel, "mate">;

/** The themes with a label of their own (spec: Kararlar). Checkmate needs none: every mate shows "MATE!". */
const THEME_LABELS: Readonly<Record<string, PatternLabel>> = { pin: "pin", fork: "fork", skewer: "skewer" };

function showsPattern(label: PatternLabel, tactics: Tactics): boolean {
  switch (label) {
    case "pin":
      return tactics.pins.length > 0;
    case "fork":
      return tactics.fork;
    case "skewer":
      return tactics.skewer;
  }
}

/** What any move shows, whoever played it: the move, the piece it takes, the check it gives. */
export function moveEvents(facts: MoveFacts, mover: Mover, travelMs: number): BoardEvent[] {
  const at = travelMs;
  const events: BoardEvent[] = [
    { type: "move", mover, from: facts.from, to: facts.to, piece: facts.piece, color: facts.color, travelMs, at },
  ];
  if (facts.captured) {
    const { square, piece, color } = facts.captured;
    // Only the player's queen and rook takes are celebrated (spec: Kararlar).
    const big = mover === "player" && (piece === "q" || piece === "r");
    events.push({ type: "capture", mover, square, piece, color, value: PIECE_VALUES[piece], big, at });
  }
  if (facts.check) {
    events.push({ type: "check", king: facts.check.king, attackers: facts.check.attackers, mate: facts.mate, at });
  }
  return events;
}

/** The pins and threats a move makes on the other side, as many as the screen shows. */
function tacticEvents(tactics: Tactics, at: number): BoardEvent[] {
  return [
    ...tactics.pins.slice(0, MARK_POOLS.pins).map(({ pinned, pinner, king }): BoardEvent => ({ type: "pin", pinned, pinner, king, at })),
    ...tactics.threats.slice(0, MARK_POOLS.threats).map(({ square, knight }): BoardEvent => ({ type: "threat", square, knight, at })),
  ];
}

export function createPuzzleEffects(events: BoardEvents, { theme = null, random = Math.random }: PuzzleEffectsOptions = {}): PuzzleEffects {
  const themeLabel = theme ? (THEME_LABELS[theme] ?? null) : null;
  let combo = 0;
  let themeShown = false;

  return {
    opponentMove(fenBefore, uci) {
      const facts = describeMove(fenBefore, uci);
      if (!facts) return;
      const at = LAND_AFTER_SLIDE_MS;
      events.emit([...moveEvents(facts, "opponent", at), ...tacticEvents(tacticsOf(facts), at)]);
    },

    playerMove(move, solved) {
      combo = nextCombo(combo, "correct");
      const at = move.slideMs;
      const facts = describeMove(move.fenBefore, move.uci);
      const tactics = facts ? tacticsOf(facts) : null;

      // Every mate shows "MATE!" and nothing else; the theme's label shows once, on the first right move
      // with its pattern, or on the last one if none had it (spec: Kararlar).
      let label: ThemeLabel | null = null;
      if (facts?.mate) label = "mate";
      else if (themeLabel && !themeShown && (solved || (tactics !== null && showsPattern(themeLabel, tactics)))) label = themeLabel;
      if (label && label !== "mate") themeShown = true;

      const moment: BoardEvent[] = [
        ...(facts ? moveEvents(facts, "player", at) : []),
        // Every right move but the last is the only one that wins there: critical (spec: Kararlar).
        { type: "correct", square: move.to, combo, critical: !solved, at },
        // The solving move has its scene: no pins or threats over it.
        ...(tactics && !solved ? tacticEvents(tactics, at) : []),
        ...(label ? [{ type: "theme", label, at } satisfies BoardEvent] : []),
      ];
      if (solved) {
        moment.push({ type: "solved", square: move.to, notation: facts ? `${facts.number} ${facts.san}!!` : "", at });
        // When the scene is over the other side gives up, next to its king.
        if (facts?.otherKing) {
          const reaction = Math.min(RESIGN_LINES - 1, Math.floor(random() * RESIGN_LINES));
          moment.push({ type: "resign", king: facts.otherKing, reaction, at: at + BRILLIANT_MS });
        }
      }
      events.emit(moment);
    },

    wrongMove(move) {
      combo = nextCombo(combo, "wrong");
      events.emit([{ type: "wrong", square: move.to, at: move.slideMs }]);
    },

    reset() {
      combo = nextCombo(combo, "reset");
      themeShown = false;
      events.emit([{ type: "reset", at: 0 }]);
    },
  };
}
