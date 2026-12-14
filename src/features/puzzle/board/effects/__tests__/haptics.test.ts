import { describe, expect, it } from "@jest/globals";

import type { BoardEvent } from "@/features/puzzle/board/effects/events";
import { hapticsFor } from "@/features/puzzle/board/effects/haptics";
import { REACTION_MS } from "@/features/puzzle/board/effects/timing";

const MOVE: BoardEvent = { type: "move", mover: "player", from: "d1", to: "d5", piece: "q", color: "w", travelMs: 220, at: 220 };

describe("effect haptics", () => {
  it("plays one haptic per instant, the strongest", () => {
    const moment: BoardEvent[] = [
      MOVE,
      { type: "capture", mover: "player", square: "d5", piece: "q", color: "b", value: 9, big: true, at: 220 },
      { type: "check", king: "d8", attackers: ["d5"], mate: false, at: 220 },
      { type: "correct", square: "d5", combo: 1, critical: true, at: 220 },
    ];
    expect(hapticsFor(moment)).toEqual([{ at: 220, kind: "heavy" }]);
  });

  it("a small capture is lighter than a check", () => {
    const moment: BoardEvent[] = [
      { type: "capture", mover: "opponent", square: "d5", piece: "p", color: "w", value: 1, big: false, at: 220 },
      { type: "check", king: "e1", attackers: ["d5"], mate: false, at: 220 },
    ];
    expect(hapticsFor(moment)).toEqual([{ at: 220, kind: "rigid" }]);
  });

  it("the solving move ends on success", () => {
    const moment: BoardEvent[] = [
      { type: "correct", square: "e8", combo: 2, critical: false, at: 0 },
      { type: "solved", square: "e8", notation: "2. Re8#!!", at: 0 },
    ];
    expect(hapticsFor(moment)).toEqual([{ at: 0, kind: "success" }]);
  });

  it("keeps different instants apart, in time order", () => {
    const moment: BoardEvent[] = [
      { type: "resign", king: "g8", reaction: 0, at: 1200 },
      { type: "wrong", square: "e4", at: 0 },
    ];
    expect(hapticsFor(moment)).toEqual([
      { at: 0, kind: "error" },
      { at: 1200, kind: "selection" },
      { at: 1200 + REACTION_MS, kind: "selection" },
    ]);
  });

  it("a plain move of the other side is silent", () => {
    expect(hapticsFor([{ ...MOVE, mover: "opponent" }])).toEqual([]);
  });
});
