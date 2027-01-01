import type { Color, PieceSymbol, Square } from "chess.js";

// =================================================================================================
// The move checker of the lessons (specs/038-learn-the-basics). A lesson's position may have no king,
// which chess.js refuses, and a lesson has to say why a move is wrong. So: how the pieces move, what
// stands in the way, and kings kept safe when there are any. No castling, no en passant: no lesson
// teaches them. Pure functions, white is always the player.
// =================================================================================================

export type LessonPieceOnBoard = { type: PieceSymbol; color: Color };
export type Position = ReadonlyMap<Square, LessonPieceOnBoard>;

/** Why a move cannot be played. */
export type RuleMistake =
  /** A straight line, for a piece that does not move in one (bishop). */
  | "straight"
  /** A diagonal, for a piece that does not move in one (rook; a pawn with nothing to take there). */
  | "diagonal"
  /** Any other way this piece never moves, or too far for it. */
  | "shape"
  /** Its own way, but something stands in it. */
  | "blocked"
  /** The king is in check and still would be. */
  | "check"
  /** The king would be attacked. */
  | "danger";

const FILES = "abcdefgh";
const STRAIGHT = [[0, 1], [1, 0], [0, -1], [-1, 0]] as const;
const DIAGONAL = [[1, 1], [1, -1], [-1, -1], [-1, 1]] as const;
const AROUND = [...STRAIGHT, ...DIAGONAL] as const;
const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]] as const;
const LINES: Partial<Record<PieceSymbol, readonly (readonly [number, number])[]>> = { r: STRAIGHT, b: DIAGONAL, q: AROUND };

const fileOf = (square: Square) => FILES.indexOf(square.charAt(0));
const rankOf = (square: Square) => Number(square.charAt(1)) - 1;

/** The square this far from another; null off the board. */
function step(square: Square, files: number, ranks: number): Square | null {
  const file = fileOf(square) + files;
  const rank = rankOf(square) + ranks;
  return file >= 0 && file < 8 && rank >= 0 && rank < 8 ? (`${FILES[file]}${rank + 1}` as Square) : null;
}

const other = (color: Color): Color => (color === "w" ? "b" : "w");
const forward = (color: Color) => (color === "w" ? 1 : -1);
const pawnStart = (color: Color) => (color === "w" ? 1 : 6);
const lastRank = (color: Color) => (color === "w" ? 7 : 0);

// ---- Positions ------------------------------------------------------------------------------------

/** Reads the placement of a FEN; whatever follows it is ignored. */
export function readPosition(fen: string): Position {
  const position = new Map<Square, LessonPieceOnBoard>();
  const rows = fen.split(" ")[0]!.split("/");
  rows.forEach((row, index) => {
    let file = 0;
    for (const letter of row) {
      if (/[1-8]/.test(letter)) {
        file += Number(letter);
        continue;
      }
      const type = letter.toLowerCase() as PieceSymbol;
      position.set(`${FILES[file]}${8 - index}` as Square, { type, color: letter === type ? "b" : "w" });
      file += 1;
    }
  });
  return position;
}

/** A FEN the board can show: the player (white) is always to move. */
export function writePosition(position: Position): string {
  const rows: string[] = [];
  for (let rank = 7; rank >= 0; rank--) {
    let row = "";
    let empty = 0;
    for (let file = 0; file < 8; file++) {
      const piece = position.get(`${FILES[file]}${rank + 1}` as Square);
      if (!piece) {
        empty += 1;
        continue;
      }
      row += `${empty || ""}${piece.color === "w" ? piece.type.toUpperCase() : piece.type}`;
      empty = 0;
    }
    rows.push(row + (empty || ""));
  }
  return `${rows.join("/")} w - - 0 1`;
}

/** The position after a piece goes from one square to another, whether it may or not. A pawn stays a pawn. */
export function afterMove(position: Position, from: Square, to: Square): Position {
  const piece = position.get(from);
  if (!piece) return position;
  const next = new Map(position);
  next.delete(from);
  next.set(to, piece);
  return next;
}

/** Whether a move takes a pawn to the last rank. */
export function promotes(position: Position, from: Square, to: Square): boolean {
  const piece = position.get(from);
  return piece?.type === "p" && rankOf(to) === lastRank(piece.color);
}

export function withPiece(position: Position, square: Square, piece: LessonPieceOnBoard): Position {
  return new Map(position).set(square, piece);
}

// ---- Moves ----------------------------------------------------------------------------------------

/** Every square the piece goes to by its own way of moving, the safety of its king aside. */
function reach(position: Position, from: Square): Square[] {
  const piece = position.get(from);
  if (!piece) return [];
  const squares: Square[] = [];
  /** Adds a square the piece may land on; true when it may go on past it. */
  const land = (to: Square | null): boolean => {
    if (!to) return false;
    const there = position.get(to);
    if (there?.color !== piece.color) squares.push(to);
    return !there;
  };

  if (piece.type === "p") {
    const ahead = step(from, 0, forward(piece.color));
    if (ahead && !position.has(ahead)) {
      squares.push(ahead);
      const two = step(from, 0, 2 * forward(piece.color));
      if (two && rankOf(from) === pawnStart(piece.color) && !position.has(two)) squares.push(two);
    }
    for (const side of [-1, 1]) {
      const to = step(from, side, forward(piece.color));
      if (to && position.get(to)?.color === other(piece.color)) squares.push(to);
    }
    return squares;
  }
  if (piece.type === "n" || piece.type === "k") {
    for (const [files, ranks] of piece.type === "n" ? JUMPS : AROUND) land(step(from, files, ranks));
    return squares;
  }
  for (const [files, ranks] of LINES[piece.type]!) {
    for (let far = 1; land(step(from, files * far, ranks * far)); far++);
  }
  return squares;
}

/** The squares of the pieces of this colour that attack a square. */
export function attackers(position: Position, square: Square, by: Color): Square[] {
  return [...position]
    .filter(([from, piece]) => {
      if (piece.color !== by || from === square) return false;
      // A pawn attacks beside the square ahead of it, whether something stands there or not.
      if (piece.type === "p") {
        return rankOf(square) - rankOf(from) === forward(by) && Math.abs(fileOf(square) - fileOf(from)) === 1;
      }
      return reach(position, from).includes(square);
    })
    .map(([from]) => from);
}

export function kingOf(position: Position, color: Color): Square | null {
  for (const [square, piece] of position) if (piece.type === "k" && piece.color === color) return square;
  return null;
}

/** Who gives check to the king of this colour; none without a king. */
export function checkers(position: Position, color: Color): Square[] {
  const king = kingOf(position, color);
  return king ? attackers(position, king, other(color)) : [];
}

/** Where the piece on this square may go: its own way of moving, its king never left attacked. */
export function legalMoves(position: Position, from: Square): Square[] {
  const piece = position.get(from);
  if (!piece) return [];
  return reach(position, from).filter((to) => checkers(afterMove(position, from, to), piece.color).length === 0);
}

/** The king of this colour is attacked and nothing helps. */
export function isMate(position: Position, color: Color): boolean {
  return (
    checkers(position, color).length > 0 &&
    [...position].every(([square, piece]) => piece.color !== color || legalMoves(position, square).length === 0)
  );
}

/** Why a move cannot be played; null when it can. */
export function mistakeOf(position: Position, from: Square, to: Square): RuleMistake | null {
  const piece = position.get(from);
  if (!piece) return null;
  if (reach(position, from).includes(to)) {
    if (checkers(afterMove(position, from, to), piece.color).length === 0) return null;
    return checkers(position, piece.color).length > 0 ? "check" : "danger";
  }
  const files = fileOf(to) - fileOf(from);
  const ranks = rankOf(to) - rankOf(from);
  const straight = files === 0 || ranks === 0;
  const diagonal = Math.abs(files) === Math.abs(ranks);
  switch (piece.type) {
    case "r":
      return straight ? "blocked" : diagonal ? "diagonal" : "shape";
    case "b":
      return diagonal ? "blocked" : straight ? "straight" : "shape";
    case "q":
      return straight || diagonal ? "blocked" : "shape";
    case "p": {
      const ahead = ranks * forward(piece.color);
      if (files === 0 && (ahead === 1 || (ahead === 2 && rankOf(from) === pawnStart(piece.color)))) return "blocked";
      return Math.abs(files) === 1 && ahead === 1 ? "diagonal" : "shape";
    }
    default:
      return "shape";
  }
}
