import { describe, expect, it } from "@jest/globals";

import { checkSquares } from "@/features/bonus/check-squares";

describe("checkSquares", () => {
  it("finds direct checks and mates, for either side", () => {
    // Re8 is mate, Rd8 is defended by nothing but still a check.
    expect(checkSquares("6k1/p4ppp/8/8/8/8/8/3RR1K1 w - - 0 1")).toEqual(["d8", "e8"]);
    expect(checkSquares("3rr1k1/8/8/8/8/8/P4PPP/6K1 b - - 0 1")).toEqual(["d1", "e1"]);
  });

  it("counts every square of a piece that uncovers a check", () => {
    expect(checkSquares("4k3/8/8/8/4N3/8/8/K3R3 w - - 0 1")).toEqual(["c3", "c5", "d2", "d6", "f2", "f6", "g3", "g5"]);
  });

  it("counts a promotion's square once, whichever piece checks", () => {
    expect(checkSquares("4k3/6P1/8/8/8/8/8/K7 w - - 0 1")).toEqual(["g8"]);
    // Only a knight checks from g8.
    expect(checkSquares("8/4k1P1/8/8/8/8/8/K7 w - - 0 1")).toEqual(["g8"]);
  });

  it("counts a square two pieces can check from once", () => {
    expect(checkSquares("4k3/8/8/8/8/8/R6R/6K1 w - - 0 1")).toEqual(["a8", "e2", "h8"]);
  });

  it("takes the king's square when castling checks", () => {
    expect(checkSquares("5k2/8/8/8/8/8/8/4K2R w K - 0 1")).toEqual(["f1", "g1", "h8"]);
  });

  it("leaves out checks a pinned piece cannot give", () => {
    // The knight on e2 is pinned to its king by the rook on e7.
    expect(checkSquares("6k1/4r3/8/8/8/8/4N3/4K3 w - - 0 1")).toEqual([]);
  });
});
