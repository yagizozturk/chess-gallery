import { beforeEach, describe, expect, it } from "@jest/globals";

import { type BoardEvent, createBoardEvents, eventOf } from "@/features/puzzle/board/effects/events";
import { createPuzzleEffects, type PuzzleEffects } from "@/features/puzzle/board/effects/puzzle-effects";
import { LAND_AFTER_SLIDE_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";

// What each moment of a puzzle publishes on the board event stream.

let moments: (readonly BoardEvent[])[];
let effects: PuzzleEffects;

beforeEach(() => {
  const events = createBoardEvents();
  moments = [];
  events.subscribe((moment) => moments.push(moment));
  effects = createPuzzleEffects(events);
});

function playerMove(fenBefore: string, uci: string, slideMs = 0): BoardMove {
  return { from: uci.slice(0, 2) as BoardMove["from"], to: uci.slice(2, 4) as BoardMove["to"], uci, fenBefore, slideMs };
}

const types = (moment: readonly BoardEvent[] | undefined) => (moment ?? []).map((event) => event.type);

describe("puzzle effects", () => {
  it("the other side's move lands after its slide, with what it takes and the check it gives", () => {
    // Black's queen takes on d1 with check.
    effects.opponentMove("3qk3/8/8/8/8/8/8/3RK3 b - - 0 1", "d8d1");
    const [moment] = moments;
    expect(types(moment)).toEqual(["move", "capture", "check"]);
    expect(eventOf(moment!, "move")).toMatchObject({ mover: "opponent", from: "d8", to: "d1", travelMs: LAND_AFTER_SLIDE_MS, at: LAND_AFTER_SLIDE_MS });
    // The other side taking a rook is an ordinary capture.
    expect(eventOf(moment!, "capture")).toMatchObject({ square: "d1", piece: "r", value: 5, big: false });
    expect(eventOf(moment!, "check")).toMatchObject({ king: "e1", attackers: ["d1"], mate: false });
  });

  it("a right move of the player is judged at the moment its piece lands", () => {
    effects.playerMove(playerMove("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1", "d1d5", 220), false);
    const [moment] = moments;
    expect(types(moment)).toEqual(["move", "capture", "correct"]);
    expect(moment!.every((event) => event.at === 220)).toBe(true);
    // The player taking a queen is a big capture.
    expect(eventOf(moment!, "capture")).toMatchObject({ mover: "player", piece: "q", value: 9, big: true });
    expect(eventOf(moment!, "correct")).toMatchObject({ square: "d5", combo: 1, critical: true });
  });

  it("counts the combo and ends it on a wrong move", () => {
    const fen = "4k3/8/8/8/8/8/8/R3K3 w - - 0 1";
    effects.playerMove(playerMove(fen, "a1a2"), false);
    effects.playerMove(playerMove(fen, "a1a3"), false);
    effects.wrongMove(playerMove(fen, "a1a4"));
    effects.playerMove(playerMove(fen, "a1a5"), false);
    const combos = moments.map((moment) => eventOf(moment, "correct")?.combo ?? null);
    expect(combos).toEqual([1, 2, null, 1]);
  });

  it("a wrong move shows only that it is wrong, not what it takes or the check it gives", () => {
    effects.wrongMove(playerMove("4k3/8/8/3q4/8/8/8/3QK3 w - - 0 1", "d1d5", 220));
    expect(moments).toEqual([[{ type: "wrong", square: "d5", at: 220 }]]);
  });

  it("the solving move is not critical: it gets its own scene", () => {
    effects.playerMove(playerMove("6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 2", "e1e8"), true);
    expect(eventOf(moments[0]!, "check")).toMatchObject({ mate: true });
    expect(eventOf(moments[0]!, "correct")).toMatchObject({ critical: false });
  });

  it("starting over clears the screen and the combo", () => {
    const fen = "4k3/8/8/8/8/8/8/R3K3 w - - 0 1";
    effects.playerMove(playerMove(fen, "a1a2"), false);
    effects.playerMove(playerMove(fen, "a1a3"), false);
    effects.reset();
    effects.playerMove(playerMove(fen, "a1a4"), false);
    expect(types(moments[2])).toEqual(["reset"]);
    expect(eventOf(moments[3]!, "correct")?.combo).toBe(1);
  });
});
