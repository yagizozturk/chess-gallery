import { describe, expect, it } from "@jest/globals";
import { SQUARES } from "chess.js";

import { cellAt, clampCell, dropSquare, edgeLabels, isInsideBoard, squareAt, squareToCell } from "@/features/puzzle/board/geometry";

const SIZE = 360; // squares of 45

describe("squareAt", () => {
  it("finds the corners from white's side", () => {
    expect(squareAt(1, 1, SIZE, "white")).toBe("a8");
    expect(squareAt(359, 1, SIZE, "white")).toBe("h8");
    expect(squareAt(1, 359, SIZE, "white")).toBe("a1");
    expect(squareAt(359, 359, SIZE, "white")).toBe("h1");
  });

  it("finds the corners from black's side (flipped)", () => {
    expect(squareAt(1, 1, SIZE, "black")).toBe("h1");
    expect(squareAt(359, 1, SIZE, "black")).toBe("a1");
    expect(squareAt(1, 359, SIZE, "black")).toBe("h8");
    expect(squareAt(359, 359, SIZE, "black")).toBe("a8");
  });

  it("changes square exactly on the line between two", () => {
    expect(squareAt(44.9, 359, SIZE, "white")).toBe("a1");
    expect(squareAt(45, 359, SIZE, "white")).toBe("b1");
  });

  it.each(["white", "black"] as const)("round-trips every square seen from %s", (orientation) => {
    for (const square of SQUARES) {
      const { column, row } = squareToCell(square, orientation);
      expect(squareAt((column + 0.5) * 45, (row + 0.5) * 45, SIZE, orientation)).toBe(square);
    }
  });

  it("flipping mirrors both the column and the row", () => {
    for (const square of SQUARES) {
      const white = squareToCell(square, "white");
      expect(squareToCell(square, "black")).toEqual({ column: 7 - white.column, row: 7 - white.row });
    }
  });
});

describe("edgeLabels", () => {
  it("follows the orientation", () => {
    expect(edgeLabels("white")).toEqual({ files: [..."abcdefgh"], ranks: [..."87654321"] });
    expect(edgeLabels("black")).toEqual({ files: [..."hgfedcba"], ranks: [..."12345678"] });
  });
});

describe("clamp", () => {
  it.each([
    [-0.01, 0],
    [-5000, 0],
    [0, 0],
    [359.99, 7],
    [360, 7],
    [5000, 7],
    [Infinity, 7],
    [-Infinity, 0],
    [NaN, 0],
  ])("puts coordinate %p in cell %p", (coordinate, cell) => {
    expect(clampCell(coordinate, 45)).toBe(cell);
  });

  it("gives the nearest edge square for a point off the board", () => {
    expect(cellAt(-900, 4000, SIZE)).toEqual({ column: 0, row: 7 });
    expect(squareAt(-900, 4000, SIZE, "white")).toBe("a1");
    expect(squareAt(-900, 4000, SIZE, "black")).toBe("h8");
  });
});

describe("dropSquare", () => {
  it("gives the square under the finger on the board, edges included", () => {
    expect(dropSquare(0, 0, SIZE, "white")).toBe("a8");
    expect(dropSquare(SIZE, SIZE, SIZE, "white")).toBe("h1");
    expect(dropSquare(200, 200, SIZE, "black")).toBe("d5");
  });

  it.each([
    [-1, 100],
    [361, 100],
    [100, -1],
    [100, 361],
    [-4000, 9000],
    [NaN, 100],
  ])("is null off the board (%p, %p): the piece goes back", (x, y) => {
    expect(isInsideBoard(x, y, SIZE)).toBe(false);
    expect(dropSquare(x, y, SIZE, "white")).toBeNull();
    expect(dropSquare(x, y, SIZE, "black")).toBeNull();
  });
});
