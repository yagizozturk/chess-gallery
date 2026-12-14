import { Chess, type Color, type PieceSymbol, type Square } from "chess.js";

import { other, PIECE_VALUES } from "@/features/puzzle/board/effects/analysis";

// =================================================================================================
// The tactics a move makes, for the board effects (specs/019-board-effects, FR-010–FR-012): the pins
// and threats it creates against the other side, and whether it forks or skewers. Only what the mover
// does to the other side: what a side does to itself is never shown, it could give the solution away.
// Pure functions over FENs, chess.js does the rules; once per move, only while the effects are on.
// =================================================================================================

/** The other side's piece on `pinned` cannot leave the line from `pinner` to its `king`. */
export type Pin = { pinned: Square; pinner: Square; king: Square };
/** The other side's piece on `square` is attacked and undefended; `knight`: a knight among its attackers. */
export type Threat = { square: Square; knight: Square | null };

export type Tactics = { pins: Pin[]; threats: Threat[]; fork: boolean; skewer: boolean };

const NO_TACTICS: Tactics = { pins: [], threats: [], fork: false, skewer: false };

type Step = readonly [file: number, rank: number];
const LINES: readonly Step[] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
const DIAGONALS: readonly Step[] = [
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];
const DIRECTIONS = [...LINES, ...DIAGONALS];

/** Worth, with the king above everything: a fork or skewer of the king always counts. */
const WORTH: Record<PieceSymbol, number> = { ...PIECE_VALUES, k: 100 };

const FILES = "abcdefgh";

type Placed = { square: Square; type: PieceSymbol; color: Color };

function squareAt(file: number, rank: number): Square | null {
  return file >= 0 && file < 8 && rank >= 1 && rank <= 8 ? (`${FILES.charAt(file)}${rank}` as Square) : null;
}

/** The first two pieces met going from `from` (not counted) one step at a time. */
function firstTwo(chess: Chess, from: Square, [fileStep, rankStep]: Step): Placed[] {
  const found: Placed[] = [];
  let file = FILES.indexOf(from.charAt(0));
  let rank = Number(from.charAt(1));
  while (found.length < 2) {
    file += fileStep;
    rank += rankStep;
    const square = squareAt(file, rank);
    if (!square) break;
    const piece = chess.get(square);
    if (piece) found.push({ square, type: piece.type, color: piece.color });
  }
  return found;
}

/** A rook, bishop or queen that moves along `step`. */
function slidesAlong(type: PieceSymbol, [fileStep, rankStep]: Step): boolean {
  if (type === "q") return true;
  return fileStep !== 0 && rankStep !== 0 ? type === "b" : type === "r";
}

function pieces(chess: Chess, color: Color): Placed[] {
  return chess
    .board()
    .flat()
    .filter((cell): cell is Placed => cell !== null && cell.color === color);
}

/** Absolute pins of `color`: one of its pieces between its king and a rook, bishop or queen of the other side. */
export function findPins(chess: Chess, color: Color): Pin[] {
  const [king] = chess.findPiece({ type: "k", color });
  if (!king) return [];
  const pins: Pin[] = [];
  for (const step of DIRECTIONS) {
    const [near, far] = firstTwo(chess, king, step);
    if (near?.color === color && far && far.color !== color && slidesAlong(far.type, step)) {
      pins.push({ pinned: near.square, pinner: far.square, king });
    }
  }
  return pins;
}

/** The pieces of `color` but its king that the other side attacks and none of its own defends. */
export function hangingPieces(chess: Chess, color: Color): Square[] {
  return pieces(chess, color)
    .filter(({ square, type }) => type !== "k" && chess.attackers(square, other(color)).length > 0 && chess.attackers(square, color).length === 0)
    .map(({ square }) => square);
}

/** The other side can take the piece on `square` for nothing, or with something worth less (Lichess's "bad spot"). */
function standsBadly(chess: Chess, square: Square, piece: Placed): boolean {
  const takers = chess.attackers(square, other(piece.color));
  if (takers.length === 0) return false;
  if (chess.attackers(square, piece.color).length === 0) return true;
  return takers.some((from) => {
    const taker = chess.get(from);
    return taker !== undefined && WORTH[taker.type] < WORTH[piece.type];
  });
}

/**
 * The piece on `square` forks: it attacks two or more of the other side's pieces (pawns aside), each
 * worth more than it, or undefended and not hitting it back; and it does not simply stand to be taken.
 * Lichess's fork, near enough.
 */
export function isFork(chess: Chess, square: Square): boolean {
  const piece = chess.get(square);
  if (!piece || piece.type === "k") return false;
  const forker: Placed = { square, ...piece };
  if (standsBadly(chess, square, forker)) return false;
  const targets = pieces(chess, other(piece.color)).filter((target) => {
    if (target.type === "p" || !chess.attackers(target.square, piece.color).includes(square)) return false;
    const worthMore = WORTH[target.type] > WORTH[piece.type];
    const loose = chess.attackers(target.square, target.color).length === 0 && !chess.attackers(square, target.color).includes(target.square);
    return worthMore || loose;
  });
  return targets.length >= 2;
}

/**
 * The rook, bishop or queen on `square` skewers: along one of its lines the first piece it meets is the
 * other side's king, queen or rook, and the next one behind it is theirs too and worth less.
 */
export function isSkewer(chess: Chess, square: Square): boolean {
  const piece = chess.get(square);
  if (!piece || (piece.type !== "q" && piece.type !== "r" && piece.type !== "b")) return false;
  if (standsBadly(chess, square, { square, ...piece })) return false;
  const victim = other(piece.color);
  return DIRECTIONS.some((step) => {
    if (!slidesAlong(piece.type, step)) return false;
    const [front, back] = firstTwo(chess, square, step);
    return front?.color === victim && back?.color === victim && WORTH[front.type] >= WORTH.r && WORTH[front.type] > WORTH[back.type];
  });
}

/** What a move does to the other side: the facts of describeMove (analysis.ts) are enough. */
export function tacticsOf({ fenBefore, fenAfter, to, color }: { fenBefore: string; fenAfter: string; to: Square; color: Color }): Tactics {
  try {
    const before = new Chess(fenBefore);
    const after = new Chess(fenAfter);
    const victim = other(color);
    // New only: a pin or a loose piece that was already there is not the move's doing.
    const pinsBefore = new Set(findPins(before, victim).map(({ pinned, pinner }) => pinned + pinner));
    const looseBefore = new Set(hangingPieces(before, victim));
    const worthOn = (square: Square) => {
      const piece = after.get(square);
      return piece ? WORTH[piece.type] : 0;
    };
    return {
      pins: findPins(after, victim).filter(({ pinned, pinner }) => !pinsBefore.has(pinned + pinner)),
      // The most valuable first: the screen shows only a few.
      threats: hangingPieces(after, victim)
        .filter((square) => !looseBefore.has(square))
        .sort((a, b) => worthOn(b) - worthOn(a))
        .map((square) => {
          const knights = after.attackers(square, color).filter((from) => after.get(from)?.type === "n");
          // The knight that just moved, if it is one of them: its L is the news.
          return { square, knight: knights.includes(to) ? to : (knights[0] ?? null) };
        }),
      fork: isFork(after, to),
      skewer: isSkewer(after, to),
    };
  } catch {
    return NO_TACTICS;
  }
}
