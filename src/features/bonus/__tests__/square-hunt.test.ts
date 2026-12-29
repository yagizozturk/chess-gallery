import { describe, expect, it } from "@jest/globals";
import type { Square } from "chess.js";

import { BLAST_MS, blastDelay, blastTotal } from "@/features/bonus/games/blast";
import { missedSquares, startHunt, tappedSquares, tapSquare, timeUp, type SquareHunt } from "@/features/bonus/games/square-hunt";

const tapAll = (hunt: SquareHunt, squares: Square[]) => squares.reduce((h, square) => tapSquare(h, square).hunt, hunt);

describe("the square hunt", () => {
  const hunt = startHunt(["d8", "e8", "h7"], 3);

  it("is won when every square is found", () => {
    const almost = tapAll(hunt, ["d8", "h7"]);
    expect(almost.status).toBe("playing");
    const last = tapSquare(almost, "e8");
    expect(last.outcome).toBe("right");
    expect(last.hunt.status).toBe("won");
  });

  it("is lost at the third wrong square, not before", () => {
    const two = tapAll(hunt, ["a1", "d8", "b1"]);
    expect(two.status).toBe("playing");
    expect(tapSquare(two, "c1").hunt.status).toBe("lost");
  });

  it("ignores a square tapped before, right or wrong", () => {
    const after = tapAll(hunt, ["d8", "a1"]);
    expect(tapSquare(after, "d8")).toEqual({ hunt: after, outcome: "ignored" });
    expect(tapSquare(after, "a1")).toEqual({ hunt: after, outcome: "ignored" });
  });

  it("ignores taps once it is over", () => {
    const over = timeUp(tapAll(hunt, ["d8"]));
    expect(over.status).toBe("lost");
    expect(tapSquare(over, "e8").outcome).toBe("ignored");
  });

  it("keeps a win when the time runs out after it", () => {
    expect(timeUp(tapAll(hunt, ["d8", "e8", "h7"])).status).toBe("won");
  });

  it("sends every tapped square, the wrong ones too", () => {
    expect(tappedSquares(tapAll(hunt, ["a1", "d8", "b1", "e8"]))).toEqual(["d8", "e8", "a1", "b1"]);
  });

  it("tells what was missed only once it is lost", () => {
    const one = tapAll(hunt, ["d8"]);
    expect(missedSquares(one)).toEqual([]);
    expect(missedSquares(timeUp(one))).toEqual(["e8", "h7"]);
    expect(missedSquares(tapAll(hunt, ["d8", "e8", "h7"]))).toEqual([]);
  });
});

describe("the bombs going off", () => {
  it("one after the other, all of them before the result", () => {
    expect(blastDelay(1)).toBeGreaterThan(blastDelay(0));
    for (const bombs of [1, 3, 7]) expect(blastTotal(bombs, false)).toBeGreaterThan(blastDelay(bombs - 1) + BLAST_MS);
    expect(blastTotal(7, false)).toBeLessThan(4000);
  });

  it("take no time with Reduce Motion on", () => {
    expect(blastTotal(5, true)).toBe(blastTotal(1, true));
  });
});
