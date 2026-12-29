import { describe, expect, it } from "@jest/globals";
import { DEFAULT_POSITION } from "chess.js";

import { addMoves, isAtLatest, isAtStart, lookFurther, shownAt, startTimeline } from "@/features/bonus/games/timeline";
import { WATCH_END_MS, WATCH_LEAD_MS, WATCH_MS, watchMoveMs } from "@/features/bonus/games/watch-pace";

const START = startTimeline(DEFAULT_POSITION);

describe("a timeline", () => {
  it("goes to the latest position with every move added", () => {
    const timeline = addMoves(START, ["e2e4", "e7e5"]);
    expect(timeline.at).toBe(2);
    expect(isAtLatest(timeline)).toBe(true);
    expect(shownAt(timeline)).toEqual({ fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", lastMove: { from: "e7", to: "e5" } });
  });

  it("never goes forward past the latest position", () => {
    const timeline = addMoves(START, ["e2e4", "e7e5"]);
    expect(lookFurther(timeline, 1)).toBe(timeline);
    const back = lookFurther(timeline, -1);
    expect(isAtLatest(back)).toBe(false);
    expect(lookFurther(lookFurther(back, 1), 1)).toEqual(timeline);
  });

  it("never goes back past the first position", () => {
    const first = lookFurther(addMoves(START, ["e2e4"]), -1);
    expect(isAtStart(first)).toBe(true);
    expect(lookFurther(first, -1)).toBe(first);
    expect(shownAt(first)).toEqual({ fen: DEFAULT_POSITION, lastMove: null });
  });

  it("comes back to the latest position when a move is played on", () => {
    const looking = lookFurther(addMoves(START, ["e2e4", "e7e5"]), -1);
    const timeline = addMoves(looking, ["g1f3"]);
    expect(timeline.moves).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(isAtLatest(timeline)).toBe(true);
  });

  it("refuses a move that cannot be played", () => {
    expect(() => addMoves(START, ["e2e5"])).toThrow("Illegal move in the game: e2e5");
  });
});

describe("the pace of watching", () => {
  it("fits any game in its time", () => {
    for (const moves of [16, 30, 72, 200]) {
      expect(WATCH_LEAD_MS + moves * watchMoveMs(moves) + WATCH_END_MS).toBeLessThanOrEqual(WATCH_MS);
    }
    expect(WATCH_MS).toBeLessThanOrEqual(15_000);
  });

  it("does not drag a short game out", () => {
    expect(watchMoveMs(4)).toBe(600);
    expect(watchMoveMs(0)).toBe(0);
  });
});
