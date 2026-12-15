import { describe, expect, it } from "@jest/globals";

import type { BoardEvent } from "@/features/puzzle/board/effects/events";
import { BUBBLE_LINE_MS, CELEBRATION_MS } from "@/features/puzzle/board/effects/timing";
import { bubbleLinesOf, scheduleBubbleLines } from "@/features/puzzle/mentor/bubble-lines";

const AT = 220;

describe("mentor bubble lines", () => {
  it("says nothing for a move with no title", () => {
    const moment: BoardEvent[] = [
      { type: "move", mover: "player", from: "e2", to: "e4", piece: "p", color: "w", travelMs: 200, at: AT },
      { type: "correct", square: "e4", combo: 1, critical: true, at: AT },
    ];
    expect(bubbleLinesOf(moment)).toEqual([]);
  });

  it("says the combo from the second right move in a row", () => {
    expect(bubbleLinesOf([{ type: "correct", square: "e4", combo: 2, critical: true, at: AT }])).toEqual([
      { line: { kind: "combo", count: 2 }, at: AT },
    ]);
  });

  it("orders the solving move's texts: the label, the combo, the notation", () => {
    const moment: BoardEvent[] = [
      { type: "correct", square: "f7", combo: 3, critical: false, at: AT },
      { type: "solved", square: "f7", notation: "25. Qf7#!!", at: AT },
      { type: "theme", label: "mate", at: AT },
    ];
    expect(bubbleLinesOf(moment).map(({ line }) => line)).toEqual([
      { kind: "label", label: "mate" },
      { kind: "combo", count: 3 },
      { kind: "notation", notation: "25. Qf7#!!" },
    ]);
  });

  it("skips a solving move without notation", () => {
    expect(bubbleLinesOf([{ type: "solved", square: "f7", notation: "", at: AT }])).toEqual([]);
  });

  it("says the lines one after another, each when its event comes", () => {
    const lines = bubbleLinesOf([
      { type: "theme", label: "fork", at: AT },
      { type: "correct", square: "c7", combo: 2, critical: true, at: AT },
    ]);
    expect(scheduleBubbleLines(lines)).toEqual([
      { line: { kind: "label", label: "fork" }, start: AT, end: AT + BUBBLE_LINE_MS },
      { line: { kind: "combo", count: 2 }, start: AT + BUBBLE_LINE_MS, end: AT + 2 * BUBBLE_LINE_MS },
    ]);
  });

  it("waits for the lines still in the bubble", () => {
    const [first] = scheduleBubbleLines([{ line: { kind: "combo", count: 2 }, at: 0 }], 500);
    expect(first).toMatchObject({ start: 500, end: 500 + BUBBLE_LINE_MS });
  });

  it("fits the solving move's three lines into its celebration", () => {
    const lines = bubbleLinesOf([
      { type: "theme", label: "mate", at: 0 },
      { type: "correct", square: "f7", combo: 3, critical: false, at: 0 },
      { type: "solved", square: "f7", notation: "25. Qf7#!!", at: 0 },
    ]);
    expect(scheduleBubbleLines(lines).at(-1)!.end).toBeLessThanOrEqual(CELEBRATION_MS);
  });
});
