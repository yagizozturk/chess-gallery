import { describe, expect, it } from "@jest/globals";

import {
  applyReply,
  applySetup,
  attemptCounters,
  countedHints,
  createPuzzle,
  currentHint,
  expectedMove,
  hintsLeft,
  moreHintsOf,
  NO_MORE_HINTS,
  playerMoveCount,
  playMove,
  type PuzzleState,
  requestHint,
} from "@/features/puzzle/engine/puzzle-engine";
import { parseUci } from "@/features/puzzle/engine/uci";

// A seed puzzle (Lichess): black's f6xg5 is the setup move, then white plays Ne7+ Kf7 Nxf5.
const FORK = {
  startFen: "6k1/6pp/p1N2p2/1pP2bP1/5P2/8/PPP5/3K4 b - - 1 28",
  setupMove: "f6g5",
  moves: "c6e7 g8f7 e7f5",
};

// Back-rank mate in one, two ways: Re8# (expected) and Rd8#.
const BACK_RANK = {
  startFen: "6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1",
  setupMove: "a7a6",
  moves: "e1e8",
};

// Promotion with no setup move: e8=Q is expected; e8=R also mates, e8=N does not.
const PROMOTION_MATE = { startFen: "k7/4P3/1K6/8/8/8/8/8 w - - 0 1", setupMove: null, moves: "e7e8q" };
// Promotion that is not a mate: only e8=Q counts.
const PROMOTION = { startFen: "8/4P3/8/8/8/k7/8/K7 w - - 0 1", setupMove: null, moves: "e7e8q" };

function started(spec: Parameters<typeof createPuzzle>[0]): PuzzleState {
  return applySetup(createPuzzle(spec));
}

describe("setup", () => {
  it("starts before the setup move and gives the turn to the player after it", () => {
    const initial = createPuzzle(FORK);
    expect(initial.phase).toBe("setup");
    expect(initial.fen).toBe(FORK.startFen);
    expect(initial.playerSide).toBe("w");

    const after = applySetup(initial);
    expect(after.phase).toBe("player");
    expect(after.lastMove).toEqual({ from: "f6", to: "g5" });
    expect(after.fen.split(" ")[1]).toBe("w");
    expect(expectedMove(after)).toBe("c6e7");
  });

  it("starts on the player's turn without a setup move", () => {
    const state = createPuzzle(PROMOTION);
    expect(state.phase).toBe("player");
    expect(state.playerSide).toBe("w");
    expect(state.lastMove).toBeNull();
  });

  it("refuses broken puzzle data", () => {
    expect(() => createPuzzle({ ...FORK, moves: "c6e7 g8f7" })).toThrow(/odd number/);
    expect(() => createPuzzle({ ...FORK, moves: "c6e8 g8f7 e7f5" })).toThrow(/Illegal move/);
    expect(() => createPuzzle({ ...FORK, setupMove: "a1a2" })).toThrow(/Illegal move/);
  });

  it("counts the player's moves", () => {
    expect(playerMoveCount(createPuzzle(FORK))).toBe(2);
    expect(playerMoveCount(createPuzzle(BACK_RANK))).toBe(1);
  });
});

describe("a correct series", () => {
  it("plays the opponent's reply and solves on the last move", () => {
    let state = started(FORK);

    const first = playMove(state, "c6e7");
    expect(first.kind).toBe("correct");
    if (first.kind !== "correct") return;
    expect(first.reply).toBe("g8f7");
    expect(first.state.phase).toBe("opponent");
    expect(playMove(first.state, "g8f7").kind).toBe("illegal"); // not the player's turn

    state = applyReply(first.state);
    expect(state.phase).toBe("player");
    expect(state.lastMove).toEqual({ from: "g8", to: "f7" });
    expect(expectedMove(state)).toBe("e7f5");

    const last = playMove(state, "e7f5");
    expect(last.kind).toBe("solved");
    if (last.kind !== "solved") return;
    expect(last.alternative).toBe(false);
    expect(last.state.phase).toBe("solved");
    expect(attemptCounters(last.state)).toEqual({ correctMoveCount: 2, wrongMoveCount: 0, hintCount: 0, maxCorrectStreak: 2 });
  });
});

describe("a wrong move", () => {
  it("keeps the position, counts the mistake and breaks the streak", () => {
    let state = started(FORK);
    const correct = playMove(state, "c6e7");
    if (correct.kind !== "correct") throw new Error("expected correct");
    state = applyReply(correct.state);
    const before = state.fen;

    const wrong = playMove(state, "e7c6");
    expect(wrong.kind).toBe("wrong");
    expect(wrong.state.fen).toBe(before);
    expect(wrong.state.phase).toBe("player");
    expect(wrong.state.wrongMoveCount).toBe(1);
    expect(wrong.state.streak).toBe(0);
    expect(wrong.state.maxStreak).toBe(1);

    const solved = playMove(wrong.state, "e7f5");
    expect(solved.kind).toBe("solved");
    expect(attemptCounters(solved.state)).toEqual({ correctMoveCount: 2, wrongMoveCount: 1, hintCount: 0, maxCorrectStreak: 1 });
  });

  it("ignores illegal moves", () => {
    const state = started(FORK);
    const outcome = playMove(state, "a1a8");
    expect(outcome.kind).toBe("illegal");
    expect(outcome.state).toBe(state);
  });

  it("does not accept a non-mating move on the last move", () => {
    expect(playMove(started(BACK_RANK), "d1d7").kind).toBe("wrong");
  });
});

describe("hints", () => {
  it("shows the piece, then the target square", () => {
    let state = started(FORK);
    expect(hintsLeft(state)).toBe(2);

    const first = requestHint(state);
    expect(first?.hint).toEqual({ level: 1, from: "c6" });
    state = first!.state;
    expect(currentHint(state)).toEqual({ level: 1, from: "c6" });
    expect(hintsLeft(state)).toBe(1);

    const second = requestHint(state);
    expect(second?.hint).toEqual({ level: 2, from: "c6", to: "e7" });
    state = second!.state;
    expect(requestHint(state)).toBeNull();
    expect(state.hintCount).toBe(2);
    expect(hintsLeft(state)).toBe(0);
  });

  it("allows two hints in the whole puzzle", () => {
    let state = requestHint(requestHint(started(FORK))!.state)!.state;

    // The next move starts with no hint shown, and none is left.
    const correct = playMove(state, "c6e7");
    if (correct.kind !== "correct") throw new Error("expected correct");
    state = applyReply(correct.state);
    expect(state.hintLevel).toBe(0);
    expect(currentHint(state)).toBeNull();
    expect(requestHint(state)).toBeNull();
    expect(attemptCounters(state).hintCount).toBe(2);
  });

  it("allows more when the line says so, still two for a move", () => {
    let state = started({ ...FORK, maxHints: 4 });
    state = requestHint(requestHint(state)!.state)!.state;
    expect(hintsLeft(state)).toBe(2);
    expect(requestHint(state)).toBeNull();
  });

  it("spreads the two hints over the moves", () => {
    // One hint on the first move leaves one for the second: its piece only.
    let state = requestHint(started(FORK))!.state;
    const correct = playMove(state, "c6e7");
    if (correct.kind !== "correct") throw new Error("expected correct");
    state = applyReply(correct.state);
    expect(hintsLeft(state)).toBe(1);

    const next = requestHint(state);
    expect(next?.hint).toEqual({ level: 1, from: "e7" });
    expect(requestHint(next!.state)).toBeNull();
    expect(next!.state.hintCount).toBe(2);
  });

  it("gives no hint outside the player's turn", () => {
    expect(requestHint(createPuzzle(FORK))).toBeNull(); // before the setup move
    const correct = playMove(started(FORK), "c6e7");
    expect(requestHint(correct.state)).toBeNull(); // waiting for the reply
  });

  it("keeps the hint shown after a wrong move", () => {
    const hinted = requestHint(started(FORK))!.state;
    const wrong = playMove(hinted, "c6d8");
    expect(wrong.kind).toBe("wrong");
    expect(currentHint(wrong.state)).toEqual({ level: 1, from: "c6" });
  });
});

describe("more hints for a player who is stuck", () => {
  const STUCK = { ...FORK, moreHints: NO_MORE_HINTS };
  const both = (state: PuzzleState) => requestHint(requestHint(state)!.state)!.state;
  /** A wrong move: the position stays, whether it brought new hints. */
  const miss = (state: PuzzleState) => {
    const outcome = playMove(state, "c6d8");
    if (outcome.kind !== "wrong") throw new Error("expected wrong");
    return outcome;
  };

  it("three wrong moves without hints bring two more, again and again", () => {
    let state = both(started(STUCK));
    for (const round of [1, 2, 3]) {
      for (const n of [1, 2, 3]) {
        const wrong = miss(state);
        expect([round, n, wrong.moreHints, hintsLeft(wrong.state)]).toEqual([round, n, n === 3, n === 3 ? 2 : 0]);
        state = wrong.state;
      }
      // Both can be taken on the same move, from its piece on.
      const piece = requestHint(state)!;
      expect(piece.hint).toEqual({ level: 1, from: "c6" });
      const square = requestHint(piece.state)!;
      expect(square.hint).toEqual({ level: 2, from: "c6", to: "e7" });
      state = square.state;
    }
    expect(state.hintCount).toBe(8);
  });

  it("the count starts when the last hint is taken", () => {
    let state = started(STUCK);
    for (let i = 0; i < 5; i++) state = miss(state).state;
    expect(hintsLeft(state)).toBe(2);
    state = both(state);
    expect([miss(state).moreHints, miss(miss(state).state).moreHints]).toEqual([false, false]);
    expect(miss(miss(miss(state).state).state).moreHints).toBe(true);
  });

  it("the server hears of two at most", () => {
    let state = both(started(STUCK));
    for (let i = 0; i < 3; i++) state = miss(state).state;
    state = both(state);
    expect(state.hintCount).toBe(4);
    expect([countedHints(state), attemptCounters(state).hintCount]).toEqual([2, 2]);
    expect(moreHintsOf(state)).toEqual({ given: 2, taken: 2, misses: 0 });
  });

  it("goes on where an earlier visit left it", () => {
    const left = started({ ...STUCK, hintsBefore: 2, moreHints: { given: 2, taken: 1, misses: 0 } });
    expect([hintsLeft(left), attemptCounters(left).hintCount]).toEqual([1, 0]);
    const waiting = started({ ...STUCK, hintsBefore: 2, moreHints: { given: 0, taken: 0, misses: 2 } });
    expect(hintsLeft(waiting)).toBe(0);
    expect(miss(waiting).moreHints).toBe(true);
  });

  it("a line that does not say so (a bonus game's) gives none", () => {
    let state = both(started(FORK));
    for (let i = 0; i < 6; i++) {
      const wrong = miss(state);
      expect(wrong.moreHints).toBe(false);
      state = wrong.state;
    }
    expect(hintsLeft(state)).toBe(0);
  });
});

describe("alternative checkmate", () => {
  it("accepts another mate on the last move", () => {
    const outcome = playMove(started(BACK_RANK), "d1d8");
    expect(outcome.kind).toBe("solved");
    if (outcome.kind !== "solved") return;
    expect(outcome.alternative).toBe(true);
    expect(outcome.state.solvedByAlternative).toBe(true);
    expect(outcome.state.correctMoveCount).toBe(1);
  });

  it("solves normally with the expected mate", () => {
    const outcome = playMove(started(BACK_RANK), "e1e8");
    expect(outcome.kind).toBe("solved");
    if (outcome.kind === "solved") expect(outcome.alternative).toBe(false);
  });

  it("allows no other move before the last one", () => {
    // Only the last move may differ from the expected one (and only with a mate).
    expect(playMove(started(FORK), "c6d8").kind).toBe("wrong");
  });
});

describe("promotion", () => {
  it("needs the expected piece", () => {
    expect(playMove(started(PROMOTION), "e7e8q").kind).toBe("solved");
    expect(playMove(started(PROMOTION), "e7e8r").kind).toBe("wrong");
    expect(playMove(started(PROMOTION), "e7e8n").kind).toBe("wrong");
  });

  it("accepts an underpromotion that also mates on the last move", () => {
    const rook = playMove(started(PROMOTION_MATE), "e7e8r");
    expect(rook.kind).toBe("solved");
    if (rook.kind === "solved") expect(rook.alternative).toBe(true);
    expect(playMove(started(PROMOTION_MATE), "e7e8n").kind).toBe("wrong");
  });

  it("reads the promotion piece from UCI", () => {
    expect(parseUci("e7e8q")).toEqual({ from: "e7", to: "e8", promotion: "q" });
    expect(parseUci("E2E4")).toEqual({ from: "e2", to: "e4" });
    expect(() => parseUci("e9e8")).toThrow();
  });

  it("matches the expected promotion case-insensitively", () => {
    expect(playMove(started(PROMOTION), "E7E8Q").kind).toBe("solved");
  });
});
