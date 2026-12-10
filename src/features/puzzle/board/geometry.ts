import type { Square } from "chess.js";

// =================================================================================================
// Board geometry: points ↔ squares. A cell is a column and a row counted from the top left corner of
// the board as drawn (0..7); orientation turns it into a chess square.
// Every point gives a cell inside the board (clamped), so no caller can index past the edge. Whether
// the finger really was on the board is a separate question: isInsideBoard.
// The functions marked "worklet" are the only ones the gesture worklets use.
// =================================================================================================

export type Orientation = "white" | "black";
export type Cell = { column: number; row: number };

const FILES = "abcdefgh";

/** Column or row of a coordinate, always 0..7. */
export function clampCell(coordinate: number, squareSize: number): number {
  "worklet";
  const cell = Math.floor(coordinate / squareSize);
  if (cell >= 7) return 7;
  // Also NaN (no comparison with it is true).
  return cell > 0 ? cell : 0;
}

export function cellAt(x: number, y: number, boardSize: number): Cell {
  "worklet";
  const squareSize = boardSize / 8;
  return { column: clampCell(x, squareSize), row: clampCell(y, squareSize) };
}

export function isInsideBoard(x: number, y: number, boardSize: number): boolean {
  return x >= 0 && y >= 0 && x <= boardSize && y <= boardSize;
}

export function cellToSquare({ column, row }: Cell, orientation: Orientation): Square {
  const file = orientation === "white" ? column : 7 - column;
  const rank = orientation === "white" ? 8 - row : row + 1;
  return `${FILES[file]}${rank}` as Square;
}

export function squareToCell(square: Square, orientation: Orientation): Cell {
  const file = FILES.indexOf(square.charAt(0));
  const rank = Number(square.charAt(1));
  return orientation === "white" ? { column: file, row: 8 - rank } : { column: 7 - file, row: rank - 1 };
}

/** Square names for the edge of the board: files left to right, ranks top to bottom. */
export function edgeLabels(orientation: Orientation): { files: string[]; ranks: string[] } {
  const cells = [0, 1, 2, 3, 4, 5, 6, 7];
  return {
    files: cells.map((column) => cellToSquare({ column, row: 7 }, orientation).charAt(0)),
    ranks: cells.map((row) => cellToSquare({ column: 0, row }, orientation).charAt(1)),
  };
}

/** The square under a point; a point off the board gives the nearest edge square. */
export function squareAt(x: number, y: number, boardSize: number, orientation: Orientation): Square {
  return cellToSquare(cellAt(x, y, boardSize), orientation);
}

/** Where a piece let go at a point lands: null off the board (the piece goes back). */
export function dropSquare(x: number, y: number, boardSize: number, orientation: Orientation): Square | null {
  return isInsideBoard(x, y, boardSize) ? squareAt(x, y, boardSize, orientation) : null;
}
