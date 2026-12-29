import { describe, expect, it } from "@jest/globals";

import { blunderPosition, bombsPosition } from "@/features/bonus/game-positions";

describe("bombsPosition", () => {
  it("takes the first position of the line with enough checks, without what was played before", () => {
    // Two rooks and a bishop: checks on d8, e8 and h7.
    const position = bombsPosition({ startFen: "6k1/pp3pp1/8/8/8/8/2B5/3RR1K1 b - - 3 30", setupMove: "a7a6", moves: ["c2h7"] });
    expect(position).toEqual({ fen: "6k1/1p3pp1/p7/8/8/8/2B5/3RR1K1 w - - 0 1", squares: ["d8", "e8", "h7"] });
  });

  it("refuses too few checks, and a player who is in check", () => {
    expect(bombsPosition({ startFen: "6k1/5ppp/8/8/8/8/8/4R1K1 w - - 0 1", setupMove: null, moves: ["e1e8"] })).toBeNull();
    expect(bombsPosition({ startFen: "4r1k1/pp3pp1/8/8/8/3B4/8/3R2K1 b - - 0 1", setupMove: "e8e1", moves: ["d1e1"] })).toBeNull();
  });
});

describe("blunderPosition", () => {
  const start = "r3k2r/ppp2ppp/2n5/3q4/8/2N5/PPP2PPP/R2Q1RK1 b kq - 0 12";

  it("is the position after the mistake, and gives nothing away", () => {
    // The queen goes where the knight takes it.
    const position = blunderPosition({ startFen: start, setupMove: "d5b5", moves: ["c3b5"] });
    expect(position).toEqual({ fen: "r3k2r/ppp2ppp/2n5/1q6/8/2N5/PPP2PPP/R2Q1RK1 w - - 0 1", square: "b5", punishment: ["c3b5"] });
  });

  it("refuses castling, a check, few pieces and a puzzle without a setup move", () => {
    expect(blunderPosition({ startFen: start, setupMove: "e8g8", moves: ["c3d5"] })).toBeNull();
    expect(blunderPosition({ startFen: start, setupMove: "d5g2", moves: ["g1g2"] })).toBeNull();
    expect(blunderPosition({ startFen: "4k3/8/8/3q4/8/2N5/8/6K1 b - - 0 1", setupMove: "d5b5", moves: ["c3b5"] })).toBeNull();
    expect(blunderPosition({ startFen: start, setupMove: null, moves: ["d5b5"] })).toBeNull();
  });

  it("refuses a punishment that castles or takes en passant", () => {
    const position = blunderPosition({ startFen: "4k3/ppp2ppp/8/3pP3/8/8/PPP2PPP/4K2R b K - 0 1", setupMove: "f7f5", moves: ["e5f6"] });
    expect(position).toBeNull();
  });
});
