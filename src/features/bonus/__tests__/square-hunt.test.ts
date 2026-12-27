import { describe, expect, it } from "@jest/globals";
import type { Square } from "chess.js";

import { startHunt, tappedSquares, tapSquare, timeUp, type SquareHunt } from "@/features/bonus/square-hunt";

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
});
