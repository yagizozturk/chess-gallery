import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { act } from "react";
import { createRoot, type Root } from "test-renderer";

import type { Journey, SaveAttemptResult, StartLevel } from "@/api/types";
import { journey as solvedJourney } from "@/features/offline/__tests__/fixtures";
import { GREETING_MS, useFirstPuzzleEvents, useGreeting, useIsFirstPuzzle } from "@/features/onboarding/use-first-puzzle";
import { applySetup, createPuzzle, playMove, type PuzzleState, requestHint } from "@/features/puzzle/engine/puzzle-engine";

// The player's first puzzle (specs/037-first-open): which one it is, how long the bubble greets, and its events.

const mockTrack = jest.fn<(event: string, properties: Record<string, unknown>) => void>();
jest.mock("@/lib/analytics", () => ({ track: (event: string, properties: Record<string, unknown>) => mockTrack(event, properties) }));

function newJourney(): Journey {
  const journey = solvedJourney();
  return {
    ...journey,
    sections: journey.sections.map((section) => ({ ...section, chapters: section.chapters.map((chapter) => ({ ...chapter, completed: false })) })),
  };
}

const SETUP = createPuzzle({ startFen: "6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1", setupMove: "a7a6", moves: "e1e8" });
const TURN = applySetup(SETUP);

let root: Root;
beforeEach(() => {
  jest.useFakeTimers();
  mockTrack.mockReset();
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

describe("useIsFirstPuzzle", () => {
  let first: boolean;
  function Screen({ journey }: { journey?: Journey }) {
    first = useIsFirstPuzzle(journey);
    return null;
  }
  const show = (journey?: Journey) => act(async () => root.render(<Screen journey={journey} />));

  it("stays the first puzzle after its solve is on the map", async () => {
    await show(newJourney());
    expect(first).toBe(true);
    await show(solvedJourney());
    expect(first).toBe(true);
  });

  it("is not the first for a player who has solved one", async () => {
    await show(solvedJourney());
    expect(first).toBe(false);
  });

  it("waits for a journey that is not there yet", async () => {
    await show();
    expect(first).toBe(false);
    await show(newJourney());
    expect(first).toBe(true);
  });
});

describe("useGreeting", () => {
  let greeting: boolean;
  function Screen({ first, engine }: { first: boolean; engine: PuzzleState | null }) {
    greeting = useGreeting(first, engine);
    return null;
  }
  const show = (first: boolean, engine: PuzzleState | null) => act(async () => root.render(<Screen first={first} engine={engine} />));
  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

  it("greets from the start, through the setup move, and a while into the player's turn", async () => {
    await show(true, null);
    expect(greeting).toBe(true);
    await wait(10_000);
    await show(true, SETUP);
    await wait(10_000);
    expect(greeting).toBe(true);
    await show(true, TURN);
    await wait(GREETING_MS - 1);
    expect(greeting).toBe(true);
    await wait(1);
    expect(greeting).toBe(false);
  });

  it("gives way to the first move and the first hint at once", async () => {
    await show(true, TURN);
    await show(true, playMove(TURN, "g1f1").state);
    expect(greeting).toBe(false);
    await show(true, TURN);
    expect(greeting).toBe(true);
    await show(true, requestHint(TURN)!.state);
    expect(greeting).toBe(false);
  });

  it("is not there in any other puzzle", async () => {
    await show(false, TURN);
    expect(greeting).toBe(false);
  });
});

describe("useFirstPuzzleEvents", () => {
  const SOLVED = { revealed_tile_index: 0 } as SaveAttemptResult;
  let quit: () => void;
  type Props = { first: boolean; level: StartLevel | null; started: boolean; result: SaveAttemptResult | null };
  function Screen(props: Props) {
    quit = useFirstPuzzleEvents(props);
    return null;
  }
  const show = (props: Partial<Props>) =>
    act(async () => root.render(<Screen first level="easy" started={false} result={null} {...props} />));

  it("started and solved, once each, with the level", async () => {
    await show({});
    expect(mockTrack).not.toHaveBeenCalled();
    await show({ started: true });
    await show({ started: true });
    await show({ started: true, result: SOLVED });
    await show({ started: true, result: SOLVED });
    expect(mockTrack.mock.calls).toEqual([
      ["first_puzzle_started", { level: "easy" }],
      ["first_puzzle_solved", { level: "easy" }],
    ]);
  });

  it("given up", async () => {
    await show({ started: true });
    await act(async () => quit());
    expect(mockTrack.mock.calls.map(([event]) => event)).toEqual(["first_puzzle_started", "first_puzzle_quit"]);
  });

  it("waits for the level, and says nothing of other puzzles", async () => {
    await show({ level: null, started: true });
    expect(mockTrack).not.toHaveBeenCalled();
    await show({ level: "hard", started: true });
    expect(mockTrack.mock.calls).toEqual([["first_puzzle_started", { level: "hard" }]]);

    mockTrack.mockReset();
    await act(async () => root.unmount());
    root = createRoot();
    await show({ first: false, started: true, result: SOLVED });
    await act(async () => quit());
    expect(mockTrack).not.toHaveBeenCalled();
  });
});
