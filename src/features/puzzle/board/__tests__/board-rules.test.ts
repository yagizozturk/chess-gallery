import { describe, expect, it } from "@jest/globals";
import type { Square } from "chess.js";

import {
  applyMove,
  type BoardPiece,
  decideMove,
  isOwnPiece,
  legalTargets,
  matedKing,
  PROMOTION_PIECES,
  trackPieces,
} from "@/features/puzzle/board/board-rules";

const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
// White: e7 pawn can go to e8 or take d8. Black's h2 pawn can go to h1 or take g1.
const PROMOTION_WHITE = "3r3k/4P3/8/8/8/8/7p/K5N1 w - - 0 1";
const PROMOTION_BLACK = "3r3k/4P3/8/8/8/8/7p/K5N1 b - - 0 1";

function at(pieces: BoardPiece[], square: Square): BoardPiece | undefined {
  return pieces.find((piece) => piece.square === square);
}

/** The pieces before and after a move, as the board tracks them. */
function track(fen: string, uci: string) {
  const before = trackPieces(fen, []);
  const played = applyMove(fen, uci)!;
  return { before, played, after: trackPieces(played.fen, before, played.move) };
}

describe("legal moves", () => {
  it("knows whose piece it is", () => {
    expect(isOwnPiece(START, "e2")).toBe(true);
    expect(isOwnPiece(START, "e7")).toBe(false);
    expect(isOwnPiece(START, "e4")).toBe(false);
  });

  it("lists the squares a piece can go to, and marks captures", () => {
    expect(legalTargets(START, "g1").map((target) => target.square).sort()).toEqual(["f3", "h3"]);
    expect(legalTargets("4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1", "e4")).toEqual(
      expect.arrayContaining([
        { square: "d5", capture: true },
        { square: "e5", capture: false },
      ]),
    );
  });

  it("marks en passant as a capture", () => {
    expect(legalTargets("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", "e5")).toContainEqual({ square: "d6", capture: true });
  });

  it("decides between a move and an illegal one", () => {
    expect(decideMove(START, "e2", "e4")).toEqual({ kind: "move", uci: "e2e4" });
    expect(decideMove(START, "e2", "e5")).toEqual({ kind: "illegal" });
    expect(decideMove(START, "e2", "e2")).toEqual({ kind: "illegal" });
    expect(decideMove(START, "e7", "e5")).toEqual({ kind: "illegal" });
    expect(decideMove(START, "e4", "e5")).toEqual({ kind: "illegal" });
    expect(applyMove(START, "e2e5")).toBeNull();
    expect(applyMove(START, "nonsense")).toBeNull();
  });

  it("finds the mated king", () => {
    expect(matedKing("rnb1kbnr/pppp1ppp/8/4p3/6Pq/5P2/PPPPP2P/RNBQKBNR w KQkq - 1 3")).toBe("e1");
    expect(matedKing(START)).toBeNull();
  });
});

describe("promotion", () => {
  it("asks for a piece, for either colour, also when taking", () => {
    expect(decideMove(PROMOTION_WHITE, "e7", "e8")).toEqual({ kind: "promotion", color: "w" });
    expect(decideMove(PROMOTION_WHITE, "e7", "d8")).toEqual({ kind: "promotion", color: "w" });
    expect(decideMove(PROMOTION_BLACK, "h2", "h1")).toEqual({ kind: "promotion", color: "b" });
    expect(decideMove(PROMOTION_BLACK, "h2", "g1")).toEqual({ kind: "promotion", color: "b" });
  });

  it("does not ask when the pawn cannot go there, or for another piece on the last rank", () => {
    expect(decideMove(PROMOTION_WHITE, "e7", "f8")).toEqual({ kind: "illegal" });
    expect(decideMove(PROMOTION_BLACK, "d8", "d1")).toEqual({ kind: "move", uci: "d8d1" });
  });

  it("shows each target once", () => {
    expect(legalTargets(PROMOTION_WHITE, "e7")).toHaveLength(2);
  });

  it.each(PROMOTION_PIECES)("plays the chosen piece (%s)", (piece) => {
    const { played } = track(PROMOTION_WHITE, `e7e8${piece}`);
    expect(at(trackPieces(played.fen, []), "e8")).toMatchObject({ type: piece, color: "w" });
  });

  it("refuses a promotion without a piece", () => {
    expect(applyMove(PROMOTION_WHITE, "e7e8")).toBeNull();
  });

  it("the pawn's view becomes the new piece, and the pawn again when taken back", () => {
    const { before, after } = track(PROMOTION_WHITE, "e7d8n");
    const pawn = at(before, "e7")!;
    expect(at(after, "d8")).toEqual({ id: pawn.id, square: "d8", type: "n", color: "w" });

    const back = trackPieces(PROMOTION_WHITE, after, { from: "d8", to: "e7" });
    expect(at(back, "e7")).toEqual(pawn);
    expect(at(back, "d8")).toMatchObject({ type: "r", color: "b" });
  });

  it("keeps the pawn's view when it waited on the last rank for the picker", () => {
    const before = trackPieces(PROMOTION_WHITE, []);
    const pawn = at(before, "e7")!;
    const waiting = before.filter((piece) => piece.square !== "d8").map((piece) => (piece === pawn ? { ...piece, square: "d8" as Square } : piece));
    const after = trackPieces(applyMove(PROMOTION_WHITE, "e7d8q")!.fen, waiting, { from: "d8", to: "d8" });
    expect(at(after, "d8")).toEqual({ id: pawn.id, square: "d8", type: "q", color: "w" });
  });
});

describe("trackPieces", () => {
  it("gives every piece its own id", () => {
    expect(new Set(trackPieces(START, []).map((piece) => piece.id)).size).toBe(32);
  });

  it("only the moved piece changes square", () => {
    const { before, after } = track(START, "g1f3");
    const changed = after.filter((piece) => before.find(({ id }) => id === piece.id)?.square !== piece.square);
    expect(changed).toEqual([{ ...at(before, "g1")!, square: "f3" }]);
  });

  it("moves the rook too when castling", () => {
    const { before, after } = track("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1", "e1g1");
    expect(at(after, "g1")?.id).toBe(at(before, "e1")?.id);
    expect(at(after, "f1")?.id).toBe(at(before, "h1")?.id);
    expect(at(after, "a1")?.id).toBe(at(before, "a1")?.id);
  });

  it("removes a captured piece, en passant included", () => {
    const { before, after } = track("4k3/8/8/3pP3/8/8/8/4K3 w - d6 0 1", "e5d6");
    expect(after).toHaveLength(before.length - 1);
    expect(at(after, "d5")).toBeUndefined();
    expect(at(after, "d6")?.id).toBe(at(before, "e5")?.id);
  });

  it("taking a capture back slides the piece home and brings the other one back", () => {
    const fen = "4k3/8/8/3p4/4P3/8/8/4K3 w - - 0 1";
    const { before, after } = track(fen, "e4d5");
    const back = trackPieces(fen, after, { from: "d5", to: "e4" });
    expect(at(back, "e4")?.id).toBe(at(before, "e4")?.id);
    expect(at(back, "d5")).toMatchObject({ type: "p", color: "b" });
    expect(back).toHaveLength(before.length);
  });
});
