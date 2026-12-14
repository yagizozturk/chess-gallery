import { beforeEach, describe, expect, it } from "@jest/globals";

import { type BoardEvent, type BoardEvents, createBoardEvents, eventOf, eventsOf, RESIGN_LINES } from "@/features/puzzle/board/effects/events";
import { createPuzzleEffects, type PuzzleEffects, type PuzzleEffectsOptions } from "@/features/puzzle/board/effects/puzzle-effects";
import { BRILLIANT_MS, LAND_AFTER_SLIDE_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import { en } from "@/i18n/en";
import { tr } from "@/i18n/tr";

// What each moment of a puzzle publishes on the board event stream.

let moments: (readonly BoardEvent[])[];
let events: BoardEvents;
let effects: PuzzleEffects;

beforeEach(() => {
  events = createBoardEvents();
  moments = [];
  events.subscribe((moment) => moments.push(moment));
  effects = createPuzzleEffects(events);
});

/** The effects of a puzzle with a theme (or a fixed pick of the other side's line). */
function withOptions(options: PuzzleEffectsOptions) {
  effects = createPuzzleEffects(events, options);
}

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

// Positions of stage 2: Ra1-e1 pins the bishop on e5 to its king and leaves it loose; Nd5-c7 forks the
// king and the rook on a8; Re1-e8 mates.
const PIN_FEN = "4k3/8/8/4b3/8/8/8/R6K w - - 0 1";
const FORK_FEN = "r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1";
const MATE_FEN = "6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 2";

const labels = () => moments.flatMap((moment) => eventsOf(moment, "theme").map((event) => event.label));

describe("tactics of a move", () => {
  it("a right move shows the pin it makes and the piece it leaves loose", () => {
    effects.playerMove(playerMove(PIN_FEN, "a1e1", 220), false);
    expect(eventOf(moments[0]!, "pin")).toEqual({ type: "pin", pinned: "e5", pinner: "e1", king: "e8", at: 220 });
    expect(eventOf(moments[0]!, "threat")).toEqual({ type: "threat", square: "e5", knight: null, at: 220 });
  });

  it("the other side's move shows what it does to the player's pieces", () => {
    effects.opponentMove("4k3/8/8/8/R7/8/8/1n2K3 b - - 0 1", "b1c3");
    expect(eventOf(moments[0]!, "threat")).toEqual({ type: "threat", square: "a4", knight: "c3", at: LAND_AFTER_SLIDE_MS });
  });

  it("not what a side does to itself", () => {
    // Black's king stops guarding its bishop, which White's rook attacks: that would give the answer away.
    effects.opponentMove("1R6/8/8/2k5/1b6/8/8/7K b - - 0 1", "c5d6");
    expect(eventOf(moments[0]!, "threat")).toBeUndefined();
  });

  it("not on the solving move, which has its scene", () => {
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), true);
    expect(eventOf(moments[0]!, "pin")).toBeUndefined();
    expect(eventOf(moments[0]!, "threat")).toBeUndefined();
  });
});

describe("the theme's label", () => {
  it("shows once, on the first right move with the theme's pattern", () => {
    withOptions({ theme: "pin" });
    effects.playerMove(playerMove(FORK_FEN, "d5c7"), false);
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), false);
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), false);
    expect(moments.map((moment) => eventOf(moment, "theme")?.label ?? null)).toEqual([null, "pin", null]);
  });

  it("a fork", () => {
    withOptions({ theme: "fork" });
    effects.playerMove(playerMove(FORK_FEN, "d5c7"), false);
    expect(labels()).toEqual(["fork"]);
  });

  it("shows on the last move when no right move had the pattern", () => {
    withOptions({ theme: "skewer" });
    effects.playerMove(playerMove(FORK_FEN, "d5c7"), false);
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), true);
    expect(labels()).toEqual(["skewer"]);
    expect(eventOf(moments[1]!, "theme")?.at).toBe(0);
  });

  it("a mate shows MATE! and nothing else", () => {
    withOptions({ theme: "pin" });
    effects.playerMove(playerMove(MATE_FEN, "e1e8"), true);
    expect(labels()).toEqual(["mate"]);
  });

  it("themes without a label show none, but a mate still does", () => {
    withOptions({ theme: "deflection" });
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), false);
    effects.playerMove(playerMove(MATE_FEN, "e1e8"), true);
    expect(labels()).toEqual(["mate"]);
  });

  it("starting over shows it again", () => {
    withOptions({ theme: "pin" });
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), false);
    effects.reset();
    effects.playerMove(playerMove(PIN_FEN, "a1e1"), false);
    expect(labels()).toEqual(["pin", "pin"]);
  });
});

describe("the solving move", () => {
  it("names the move, then the other side gives up when the scene is over", () => {
    withOptions({ random: () => 0.99 });
    effects.playerMove(playerMove(MATE_FEN, "e1e8", 220), true);
    const [moment] = moments;
    expect(eventOf(moment!, "solved")).toEqual({ type: "solved", square: "e8", notation: "2. Re8#!!", at: 220 });
    expect(eventOf(moment!, "resign")).toEqual({ type: "resign", king: "g8", reaction: RESIGN_LINES - 1, at: 220 + BRILLIANT_MS });
  });

  it("numbers a Black move with three dots", () => {
    effects.playerMove(playerMove("3qk3/8/8/8/8/8/8/3RK3 b - - 0 25", "d8d1"), true);
    expect(eventOf(moments[0]!, "solved")?.notation).toBe("25... Qxd1+!!");
  });

  it("picks the other side's line at random", () => {
    withOptions({ random: () => 0 });
    effects.playerMove(playerMove(MATE_FEN, "e1e8"), true);
    expect(eventOf(moments[0]!, "resign")?.reaction).toBe(0);
  });

  it("a right move that does not solve has no scene", () => {
    effects.playerMove(playerMove(MATE_FEN, "e1e8"), false);
    expect(eventOf(moments[0]!, "solved")).toBeUndefined();
    expect(eventOf(moments[0]!, "resign")).toBeUndefined();
  });

  it("every line the other side can say is translated", () => {
    expect(Object.keys(en.puzzle.effects.reactions)).toHaveLength(RESIGN_LINES);
    expect(Object.keys(tr.puzzle.effects.reactions)).toHaveLength(RESIGN_LINES);
  });
});
