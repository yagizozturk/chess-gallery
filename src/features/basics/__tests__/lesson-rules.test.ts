import { describe, expect, it } from "@jest/globals";
import { Chess, type Square } from "chess.js";

import { checkers, isMate, legalMoves, mistakeOf, type Position, readPosition, writePosition } from "@/features/basics/lesson-rules";

// The lessons' own move checker, held against chess.js wherever chess.js can judge (positions with both
// kings), and on its own where it cannot: no king, and why a move is wrong.

/** The same games every run. */
function seeded(seed: number) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

/** from+to of every legal move of the side to move; castling and en passant aside, which no lesson has. */
function chessMoves(chess: Chess): string[] {
  const moves = chess.moves({ verbose: true }).filter((move) => !move.isKingsideCastle() && !move.isQueensideCastle() && !move.isEnPassant());
  return [...new Set(moves.map((move) => move.from + move.to))].sort();
}

function ownMoves(position: Position, color: "w" | "b"): string[] {
  return [...position]
    .filter(([, piece]) => piece.color === color)
    .flatMap(([from]) => legalMoves(position, from).map((to) => from + to))
    .sort();
}

describe("held against chess.js", () => {
  it("finds the same moves, checks and mates in the positions of random games", () => {
    const random = seeded(38);
    let positions = 0;
    for (let game = 0; game < 24; game++) {
      const chess = new Chess();
      for (let ply = 0; ply < 120 && !chess.isGameOver(); ply++) {
        const moves = chess.moves();
        chess.move(moves[Math.floor(random() * moves.length)]!);
        const position = readPosition(chess.fen());
        const turn = chess.turn();
        expect(ownMoves(position, turn)).toEqual(chessMoves(chess));
        expect(checkers(position, turn).length > 0).toBe(chess.inCheck());
        // En passant can be the only way out of a mate: not in these games.
        expect(isMate(position, turn)).toBe(chess.isCheckmate());
        positions++;
      }
    }
    expect(positions).toBeGreaterThan(1500);
  });

  it("knows a mate from a check", () => {
    const positions = [
      "4R1k1/5ppp/8/8/8/8/8/6K1", // back rank
      "4R1k1/5pp1/8/8/8/8/8/6K1", // the same with a way out
      "6rk/5Npp/8/8/8/8/8/6K1", // smothered
      "r1bqkb1r/pppp1Qpp/2n2n2/4p3/2B1P3/8/PPPP1PPP/RNB1K1NR", // the queen is protected
      "rnbqkbnr/pppp1Qpp/8/4p3/4P3/8/PPPP1PPP/RNB1KBNR", // and here she is not
      "3R2k1/5ppp/8/8/8/8/3r4/6K1", // the rook can be taken
      "4R1k1/5ppp/3b4/8/8/8/8/6K1", // a bishop can step in between
    ];
    const mates = positions.map((placement) => isMate(readPosition(placement), "b"));
    expect(mates).toEqual(positions.map((placement) => new Chess(`${placement} b - - 0 1`).isCheckmate()));
    expect(mates).toEqual([true, false, true, true, false, false, false]);
    expect(isMate(readPosition("6k1/5ppp/8/8/8/8/8/4R1K1"), "b")).toBe(false);
  });
});

describe("positions", () => {
  it("reads and writes a placement", () => {
    for (const placement of ["8/8/8/8/3R4/8/8/8", "6k1/1p3ppp/8/7r/8/8/8/R6K", "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR"]) {
      expect(writePosition(readPosition(placement))).toBe(`${placement} w - - 0 1`);
    }
  });
});

describe("without a king", () => {
  const moves = (placement: string, from: Square) => legalMoves(readPosition(placement), from).sort();

  it("moves every piece its own way", () => {
    expect(moves("8/8/8/8/3R4/8/8/8", "d4")).toHaveLength(14);
    expect(moves("8/8/8/8/3B4/8/8/8", "d4")).toHaveLength(13);
    expect(moves("8/8/8/8/3Q4/8/8/8", "d4")).toHaveLength(27);
    expect(moves("8/8/8/8/3N4/8/8/8", "d4")).toEqual(["b3", "b5", "c2", "c6", "e2", "e6", "f3", "f5"]);
    expect(moves("8/8/8/8/8/8/4P3/8", "e2")).toEqual(["e3", "e4"]);
    expect(moves("8/8/8/8/8/4P3/8/8", "e3")).toEqual(["e4"]);
  });

  it("stops at a piece, takes only the other side's, and jumps only with the knight", () => {
    expect(moves("8/8/3p4/8/1P1R4/8/8/8", "d4")).toEqual(["c4", "d1", "d2", "d3", "d5", "d6", "e4", "f4", "g4", "h4"]);
    expect(moves("8/8/8/3pn3/3P4/8/8/8", "d4")).toEqual(["e5"]);
    expect(moves("8/8/8/2ppp3/2pNp3/2ppp3/8/8", "d4")).toHaveLength(8);
  });
});

describe("why a move is wrong", () => {
  const why = (placement: string, from: Square, to: Square) => mistakeOf(readPosition(placement), from, to);

  it("names the way a piece does not move", () => {
    expect(why("8/8/8/8/3R4/8/8/8", "d4", "f6")).toBe("diagonal");
    expect(why("8/8/8/8/3R4/8/8/8", "d4", "e6")).toBe("shape");
    expect(why("8/8/8/8/3B4/8/8/8", "d4", "d6")).toBe("straight");
    expect(why("8/8/8/8/3B4/8/8/8", "d4", "e6")).toBe("shape");
    expect(why("8/8/8/8/3Q4/8/8/8", "d4", "e6")).toBe("shape");
    expect(why("8/8/8/8/3N4/8/8/8", "d4", "d6")).toBe("shape");
    expect(why("8/8/8/8/3K4/8/8/8", "d4", "d6")).toBe("shape");
  });

  it("says when something is in the way", () => {
    expect(why("8/3p4/3p4/8/3R4/8/8/8", "d4", "d7")).toBe("blocked");
    expect(why("8/6p1/5p2/8/3B4/8/8/8", "d4", "g7")).toBe("blocked");
    expect(why("8/8/8/8/8/4p3/4P3/8", "e2", "e3")).toBe("blocked");
    expect(why("8/8/8/8/8/4p3/4P3/8", "e2", "e4")).toBe("blocked");
  });

  it("knows a pawn's ways", () => {
    expect(why("8/8/8/8/8/8/4P3/8", "e2", "f3")).toBe("diagonal");
    expect(why("8/8/8/8/8/8/4P3/8", "e2", "e1")).toBe("shape");
    expect(why("8/8/8/8/8/8/4P3/8", "e2", "e5")).toBe("shape");
    expect(why("8/8/8/8/8/4P3/8/8", "e3", "e5")).toBe("shape");
  });

  it("keeps the king safe", () => {
    expect(why("4r3/8/8/8/3K4/8/8/8", "d4", "e4")).toBe("danger");
    expect(why("4r3/8/8/8/8/8/8/4K3", "e1", "e2")).toBe("check");
    expect(why("4r3/8/8/8/8/8/8/4K3", "e1", "d2")).toBeNull();
    // Another piece moved while the king is in check.
    expect(why("6k1/1p3ppp/8/7r/8/8/8/R6K", "a1", "a8")).toBe("check");
  });
});
