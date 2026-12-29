import { Chess, type Square } from "chess.js";

import { parseMoveList, parseUci, toUci, type Uci } from "@/features/puzzle/engine/uci";

// =================================================================================================
// Puzzle engine: the rules of one puzzle as pure functions over an immutable state, with no UI.
// Adapted from ChessVolt's move-sequence controller (features/move-sequence/hooks/
// use-move-sequence-controller.ts): moves alternate player, opponent, player…; the player's move is
// compared to the expected one in UCI; the opponent's reply follows; two hint levels per move.
// Changed here: at most two hints in the whole puzzle (ChessVolt allows two per move).
// Added here: the setup move (the opponent's move played before the player's turn) and, on the
// player's last move, any other checkmate is accepted too (as Lichess does).
// =================================================================================================

export type Side = "w" | "b";

export type PuzzleSpec = {
  /** Position before the setup move. */
  startFen: string;
  /** The opponent's move played automatically before the player's first move (null: none). */
  setupMove: Uci | null;
  /** Space-separated UCI, or a list: player, opponent, player, … ending on a player move. */
  moves: string | Uci[];
  /** Hints taken in it on an earlier visit that never ended: they count towards the puzzle's two. */
  hintsBefore?: number;
  /** Hints in the whole line, if not a puzzle's two (each move still has two at most). */
  maxHints?: number;
};

export type Phase =
  /** The setup move has not been played yet. */
  | "setup"
  /** The player's turn. */
  | "player"
  /** The player moved correctly; the opponent's reply is due (applyReply). */
  | "opponent"
  | "solved";

export type HintLevel = 0 | 1 | 2;

export type LastMove = { from: Square; to: Square };

export type PuzzleState = {
  readonly setupMove: Uci | null;
  readonly moves: readonly Uci[];
  readonly fen: string;
  readonly phase: Phase;
  /** Index in `moves` of the next move to be played. */
  readonly ply: number;
  readonly playerSide: Side;
  readonly lastMove: LastMove | null;
  readonly correctMoveCount: number;
  readonly wrongMoveCount: number;
  /** Hints taken in the whole puzzle, at most `maxHints`. */
  readonly hintCount: number;
  readonly maxHints: number;
  /** Those of them taken on an earlier visit. */
  readonly hintsBefore: number;
  /** Hints shown for the current move (0, 1 = piece, 2 = target square). */
  readonly hintLevel: HintLevel;
  /** Correct moves in a row since the last wrong one. */
  readonly streak: number;
  readonly maxStreak: number;
  /** The player finished with a checkmate other than the expected move. */
  readonly solvedByAlternative: boolean;
};

/** Hint levels for one move: the piece, then the target square. */
export const MAX_HINTS_PER_MOVE = 2;
/** Hints in the whole puzzle (save_puzzle_attempt refuses more). */
export const MAX_HINTS_PER_PUZZLE = 2;

export type MoveOutcome =
  /** Not a legal move in the position (the board normally prevents this). Nothing changes. */
  | { kind: "illegal"; state: PuzzleState }
  /** Wrong move: the position stays as it was, the mistake is counted. */
  | { kind: "wrong"; state: PuzzleState }
  /** Expected move; `reply` is the opponent's answer, to play with applyReply. */
  | { kind: "correct"; state: PuzzleState; reply: Uci }
  /** The puzzle is solved. */
  | { kind: "solved"; state: PuzzleState; alternative: boolean };

export type Hint = { level: 1; from: Square } | { level: 2; from: Square; to: Square };

function sideToMove(fen: string): Side {
  return fen.split(" ")[1] === "b" ? "b" : "w";
}

/** Plays a UCI move on a FEN; null when illegal. */
function play(fen: string, uci: Uci): { fen: string; lastMove: LastMove; checkmate: boolean } | null {
  const chess = new Chess(fen);
  try {
    const move = chess.move(parseUci(uci));
    return { fen: chess.fen(), lastMove: { from: move.from, to: move.to }, checkmate: chess.isCheckmate() };
  } catch {
    return null;
  }
}

/** The starting state, before the setup move. Throws when the puzzle data is not playable. */
export function createPuzzle(spec: PuzzleSpec): PuzzleState {
  const moves = typeof spec.moves === "string" ? parseMoveList(spec.moves) : spec.moves.map((m) => m.toLowerCase());
  if (moves.length === 0 || moves.length % 2 === 0) {
    throw new Error("A puzzle has an odd number of moves, ending on the player's move");
  }

  // Check every move up front, so a broken puzzle fails before the player starts.
  let fen = new Chess(spec.startFen).fen();
  for (const uci of spec.setupMove ? [spec.setupMove, ...moves] : moves) {
    const next = play(fen, uci);
    if (!next) throw new Error(`Illegal move in puzzle: ${uci}`);
    fen = next.fen;
  }

  const startFen = new Chess(spec.startFen).fen();
  const maxHints = spec.maxHints ?? MAX_HINTS_PER_PUZZLE;
  const hintsBefore = Math.min(maxHints, Math.max(0, spec.hintsBefore ?? 0));
  const afterSetup = spec.setupMove ? play(startFen, spec.setupMove)!.fen : startFen;

  return {
    setupMove: spec.setupMove ? spec.setupMove.toLowerCase() : null,
    moves,
    fen: startFen,
    phase: spec.setupMove ? "setup" : "player",
    ply: 0,
    playerSide: sideToMove(afterSetup),
    lastMove: null,
    correctMoveCount: 0,
    wrongMoveCount: 0,
    hintCount: hintsBefore,
    maxHints,
    hintsBefore,
    hintLevel: 0,
    streak: 0,
    maxStreak: 0,
    solvedByAlternative: false,
  };
}

/** Plays the setup move: the player's turn starts. */
export function applySetup(state: PuzzleState): PuzzleState {
  if (state.phase !== "setup") return state;
  const next = state.setupMove ? play(state.fen, state.setupMove) : null;
  if (!next) return { ...state, phase: "player" };
  return { ...state, fen: next.fen, lastMove: next.lastMove, phase: "player" };
}

/** Number of moves the player has to find. */
export function playerMoveCount(state: PuzzleState): number {
  return (state.moves.length + 1) / 2;
}

export function expectedMove(state: PuzzleState): Uci | null {
  return state.phase === "player" ? (state.moves[state.ply] ?? null) : null;
}

/** The player's move. */
export function playMove(state: PuzzleState, uci: Uci): MoveOutcome {
  if (state.phase !== "player") return { kind: "illegal", state };

  const played = uci.toLowerCase();
  const result = play(state.fen, played);
  if (!result) return { kind: "illegal", state };

  const expected = state.moves[state.ply];
  const isLastMove = state.ply === state.moves.length - 1;
  const isExpected = normalize(played) === normalize(expected);
  const isAlternativeMate = !isExpected && isLastMove && result.checkmate;

  if (!isExpected && !isAlternativeMate) {
    return {
      kind: "wrong",
      state: { ...state, wrongMoveCount: state.wrongMoveCount + 1, streak: 0 },
    };
  }

  const streak = state.streak + 1;
  const advanced: PuzzleState = {
    ...state,
    fen: result.fen,
    lastMove: result.lastMove,
    ply: state.ply + 1,
    correctMoveCount: state.correctMoveCount + 1,
    streak,
    maxStreak: Math.max(state.maxStreak, streak),
    hintLevel: 0,
  };

  if (isLastMove) {
    return {
      kind: "solved",
      state: { ...advanced, phase: "solved", solvedByAlternative: isAlternativeMate },
      alternative: isAlternativeMate,
    };
  }

  return { kind: "correct", state: { ...advanced, phase: "opponent" }, reply: state.moves[state.ply + 1]! };
}

/** Plays the opponent's reply after a correct move: the player's turn again. */
export function applyReply(state: PuzzleState): PuzzleState {
  if (state.phase !== "opponent") return state;
  const reply = state.moves[state.ply];
  const next = reply ? play(state.fen, reply) : null;
  if (!next) return state;
  return { ...state, fen: next.fen, lastMove: next.lastMove, ply: state.ply + 1, phase: "player", hintLevel: 0 };
}

/** Hints the player can still take in this puzzle. */
export function hintsLeft(state: PuzzleState): number {
  return Math.max(0, state.maxHints - state.hintCount);
}

/**
 * The next hint for the current move: first the piece, then the target square. Null when the move has
 * both or the puzzle's hints are used up.
 */
export function requestHint(state: PuzzleState): { state: PuzzleState; hint: Hint } | null {
  const expected = expectedMove(state);
  if (!expected || state.hintLevel >= MAX_HINTS_PER_MOVE || hintsLeft(state) === 0) return null;
  const { from, to } = parseUci(expected);
  const level = (state.hintLevel + 1) as 1 | 2;
  return {
    state: { ...state, hintLevel: level, hintCount: state.hintCount + 1 },
    hint: level === 1 ? { level, from } : { level, from, to },
  };
}

/** The hint currently shown, if any (to redraw after a wrong move). */
export function currentHint(state: PuzzleState): Hint | null {
  const expected = expectedMove(state);
  if (!expected || state.hintLevel === 0) return null;
  const { from, to } = parseUci(expected);
  return state.hintLevel === 1 ? { level: 1, from } : { level: 2, from, to };
}

/** The counters save_puzzle_attempt takes: this attempt's own (the server knows of the hints before it). */
export function attemptCounters(state: PuzzleState) {
  return {
    correctMoveCount: state.correctMoveCount,
    wrongMoveCount: state.wrongMoveCount,
    hintCount: state.hintCount - state.hintsBefore,
    maxCorrectStreak: state.maxStreak,
  };
}

function normalize(uci: Uci | undefined): string {
  return uci ? toUci(parseUci(uci)) : "";
}
