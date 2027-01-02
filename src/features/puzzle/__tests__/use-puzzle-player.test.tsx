import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Square } from "chess.js";
import { act } from "react";
import { AppState, type AppStateStatus } from "react-native";
import { createRoot, type Root } from "test-renderer";

import type { Journey } from "@/api/types";
import { pack } from "@/features/offline/__tests__/fixtures";
import { offlineStore } from "@/features/offline/store";
import type { BoardEvent } from "@/features/puzzle/board/effects/events";
import { CELEBRATION_MS } from "@/features/puzzle/board/effects/timing";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";
import { RULES } from "@/features/titles/__tests__/rules-fixture";
import { deviceStore } from "@/lib/kv-store";

// The puzzle player against a fake server that hands out attempts like private.assign_puzzle: the
// chapter's started attempt if there is one, a new one otherwise. Checks how many attempts one visit
// to a puzzle leaves behind.

type Attempt = { id: string; status: string; started_at: string | null };
/** What the server adds to an assignment and to a save (specs/035-title-bar); none by default, as an older server. */
let stakes: Record<string, unknown>;
let saved: Record<string, unknown>;

const mockRpc = jest.fn<(name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args) },
}));
/** The sounds played, in order: "opponent:move", "correct:combo", "wrong", "hint", "solved". */
const mockSounds: string[] = [];
jest.mock("@/features/puzzle/board/use-board-feedback", () => {
  const feedback = {
    opponentMoved: (sound: string) => mockSounds.push(`opponent:${sound}`),
    correct: (sound: string) => mockSounds.push(`correct:${sound}`),
    wrong: () => mockSounds.push("wrong"),
    hint: () => mockSounds.push("hint"),
    solved: () => mockSounds.push("solved"),
  };
  return { useBoardFeedback: () => feedback };
});

// Online unless a test says otherwise, nothing waiting to sync: the server's flow (offline play has its own
// tests in features/offline).
let mockOnline = true;
jest.mock("@/lib/network", () => ({ isOnline: () => mockOnline }));
jest.mock("@/features/offline/sync", () => ({ syncNow: () => Promise.resolve() }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000000" }));

/** The analytics events sent, as [event, properties]. */
const mockTrack = jest.fn<(event: string, properties: Record<string, unknown>) => void>();
jest.mock("@/lib/analytics", () => ({ track: (event: string, properties: Record<string, unknown>) => mockTrack(event, properties) }));

const CHAPTER = "chapter-1";
// Mate in one after the setup move.
const PUZZLE = { start_fen: "6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1", setup_move: "a7a6", moves: "e1e8" };
const SOLUTION: BoardMove = { from: "e1", to: "e8", uci: "e1e8", fenBefore: "6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 2", slideMs: 0 };
// Four quiet moves of the white king, the black king stepping back and forth: room for a combo.
const LONG_PUZZLE = { start_fen: "6k1/8/8/8/8/8/8/K6R b - - 0 1", setup_move: "g8g7", moves: "a1b1 g7g8 b1c1 g8g7 c1d1 g7g8 d1e1" };

const JOURNEY = { sections: [], player: { coins: 500, clean_streak: 0, day_streak: 0 }, brush_rules: RULES } as unknown as Journey;

let puzzle: typeof PUZZLE;

let attempts: Attempt[];
let effectsOn: boolean;
let quietSetup: boolean;
let player: ReturnType<typeof usePuzzlePlayer>;
let root: Root;
let client: QueryClient;

function assign(): Attempt {
  let attempt = attempts.find(({ status }) => status === "started");
  if (!attempt) {
    attempt = { id: `attempt-${attempts.length + 1}`, status: "started", started_at: null };
    attempts.push(attempt);
  }
  return attempt;
}

function row(attempt: Attempt) {
  return [{ attempt_id: attempt.id, puzzle_id: "puzzle-1", puzzle_type: "tactic", ...puzzle, started_at: attempt.started_at, ...stakes }];
}

function server(name: string, args: Record<string, unknown>): unknown {
  switch (name) {
    // Assigns too. The player used to read it as a query, which ran again after the save.
    case "next_puzzle_for_chapter":
      return row(assign());
    case "start_puzzle_attempt": {
      const attempt = assign();
      attempt.started_at ??= new Date().toISOString();
      return row(attempt);
    }
    case "save_puzzle_attempt": {
      const attempt = attempts.find(({ id }) => id === args.p_attempt_id)!;
      attempt.status = String(args.p_status);
      return { attempt_id: attempt.id, revealed_tile_index: 0, ...saved };
    }
    default:
      return null;
  }
}

function Player() {
  player = usePuzzlePlayer(CHAPTER, { effects: effectsOn, quietSetup, journey: JOURNEY });
  return null;
}

/** Lets timers, requests and renders settle. */
async function settle(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

/** Opens the puzzle and lets the setup move play; `listen` hears the board events from the start. */
async function open(listen?: (moment: readonly BoardEvent[]) => void) {
  root = createRoot();
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <Player />
      </QueryClientProvider>,
    );
  });
  await settle(50);
  if (listen) player.events.subscribe(listen);
  await settle(1000);
}

/** The player's move `uci` from the position on the board, dropped on its square. */
function drop(uci: string): BoardMove {
  return { from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, uci, fenBefore: player.engine!.fen, slideMs: 0 };
}

/** Plays the player's move and lets the reply come. */
async function play(uci: string) {
  await act(async () => player.onMove(drop(uci)));
  await settle(1000);
}

/** The counters the last save sent, without what differs from one attempt to the next. */
function savedCounters() {
  const saves = mockRpc.mock.calls.filter(([name]) => name === "save_puzzle_attempt");
  const { p_attempt_id: _attempt, p_client_duration_ms: _duration, ...counters } = saves[saves.length - 1]?.[1] ?? {};
  return counters;
}

beforeEach(() => {
  jest.useFakeTimers();
  attempts = [];
  stakes = {};
  saved = {};
  mockOnline = true;
  offlineStore().setUser(null);
  for (const key of ["puzzle.memory", "offline.queue", "offline.pack"]) deviceStore().remove(`${key}.player-1`);
  effectsOn = false;
  quietSetup = false;
  puzzle = PUZZLE;
  mockSounds.length = 0;
  mockTrack.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  mockRpc.mockReset();
  mockRpc.mockImplementation(async (name, args) => ({ data: server(name, args), error: null }));
});

afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  jest.useRealTimers();
});

describe("attempts opened by one visit to a puzzle", () => {
  it("solving leaves the finished attempt and no new one", async () => {
    await open();
    expect(player.status).toBe("playing");
    expect(attempts).toHaveLength(1);

    await act(async () => player.onMove(SOLUTION));
    await settle(5000);

    expect(player.status).toBe("result");
    expect(attempts).toEqual([expect.objectContaining({ id: "attempt-1", status: "completed" })]);
  });

  it("giving up leaves the abandoned attempt and no new one", async () => {
    await open();
    const done = jest.fn();
    await act(async () => player.abandon(done));
    await settle(5000);

    expect(done).toHaveBeenCalledTimes(1);
    expect(attempts).toEqual([expect.objectContaining({ id: "attempt-1", status: "abandoned" })]);
  });

  it("the next visit opens a new attempt", async () => {
    await open();
    await act(async () => player.abandon(() => undefined));
    await settle(1000);
    await act(async () => root.unmount());

    await open();
    expect(player.assignment?.attempt_id).toBe("attempt-2");
    expect(attempts).toHaveLength(2);
  });
});

describe("the first puzzle (specs/037-first-open)", () => {
  it("its setup move makes no sound, every other sound stays", async () => {
    quietSetup = true;
    await open();
    expect(player.status).toBe("playing");
    expect(mockSounds).toEqual([]);
    await act(async () => player.onMove(SOLUTION));
    expect(mockSounds).toEqual(["solved"]);
  });
});

describe("analytics", () => {
  it("a solve sends its start and its finish with the counters", async () => {
    await open();
    await act(async () => player.hint());
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);

    expect(mockTrack.mock.calls.map(([event]) => event)).toEqual(["puzzle_started", "puzzle_finished"]);
    expect(mockTrack.mock.calls[0]?.[1]).toEqual({ puzzle_rating: undefined, theme: undefined, restart: false, offline: false });
    expect(mockTrack.mock.calls[1]?.[1]).toEqual(
      expect.objectContaining({ result: "solved", hint_count: 1, wrong_move_count: 0, coins: 0, first_solve: false }),
    );
  });

  it("giving up finishes as abandoned", async () => {
    await open();
    await act(async () => player.abandon(() => undefined));
    await settle(1000);

    expect(mockTrack).toHaveBeenLastCalledWith("puzzle_finished", expect.objectContaining({ result: "abandoned", hint_count: 0 }));
  });
});

describe("brushes at stake", () => {
  const called = (name: string) => mockRpc.mock.calls.filter(([called]) => called === name).length;

  it("reports a wrong move as it is made, a right one as before", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await play("a1b1");
    expect([called("record_puzzle_move"), called("record_wrong_move")]).toEqual([1, 0]);
    await play("b1b2");
    expect([called("record_puzzle_move"), called("record_wrong_move")]).toEqual([1, 1]);
  });

  it("the hint says what is left: half, then nothing, and no word after a wrong move", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    expect(player.hintKeeps).toBe(0.5);
    await act(async () => player.hint());
    expect(player.hintKeeps).toBe(0);
    await play("a1a2");
    expect(player.hintKeeps).toBeNull();
  });

  it("a mistake of an earlier visit is remembered", async () => {
    stakes = { brush_state: "open", had_mistake: true, brush_loss: 5 };
    await open();
    expect(player.hintKeeps).toBeNull();
    expect(player.abandonLoss).toEqual({ amount: 5, about: false });
  });

  it("nothing is at stake in a puzzle lost or solved before", async () => {
    stakes = { brush_state: "lost", had_mistake: false, brush_loss: 0 };
    await open();
    expect([player.hintKeeps, player.abandonLoss]).toEqual([null, null]);
  });
});

describe("giving up (specs/041-result-polish)", () => {
  const LOSS = { revealed_tile_index: null, coins: { total: 0, puzzle: 0, lost: 5, outcome: "loss" }, balance: { before: 500, after: 495 } };
  const giveUp = async () => {
    const left = jest.fn<(costs: boolean) => void>();
    await act(async () => player.abandon(left));
    await settle(5000);
    expect(player.result).toBeNull();
    expect(player.status).not.toBe("result");
    return left.mock.calls;
  };

  it("leaves without a result, saved, its loss told and counted", async () => {
    saved = LOSS;
    await open();
    expect(await giveUp()).toEqual([[true]]);
    expect(attempts[0]?.status).toBe("abandoned");
    expect(mockTrack).toHaveBeenCalledWith("puzzle_finished", expect.objectContaining({ result: "abandoned", offline: false }));
    expect(mockTrack).toHaveBeenCalledWith("brush_lost", { amount: 5, level: 7 });
  });

  it("says so when it took nothing", async () => {
    saved = { ...LOSS, coins: { ...LOSS.coins, lost: 0 } };
    await open();
    expect(await giveUp()).toEqual([[false]]);
    expect(mockTrack).not.toHaveBeenCalledWith("brush_lost", expect.anything());
  });

  it("offline goes to the queue and leaves; the loss is known after the sync", async () => {
    goOffline();
    await open();
    await takeHint();
    expect(await giveUp()).toEqual([[true]]);
    expect(offlineStore().get().queue).toEqual([expect.objectContaining({ status: "abandoned", hintCount: 1, brushRules: true })]);
    expect(mockTrack).toHaveBeenCalledWith("puzzle_finished", expect.objectContaining({ result: "abandoned", offline: true }));
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("offline a puzzle lost before costs nothing more", async () => {
    goOffline();
    await open();
    await giveUp();
    await close();
    await open();
    expect(await giveUp()).toEqual([[false]]);
  });

  it("a save that fails leaves all the same, and nothing was taken", async () => {
    await open();
    mockRpc.mockImplementation(async () => ({ data: null, error: { message: "server error" } }));
    expect(await giveUp()).toEqual([[false]]);
    expect(offlineStore().get().queue).toEqual([]);
  });

  it("the connection gone mid-puzzle: the save goes to the queue", async () => {
    goOffline();
    mockOnline = true;
    stakes = { puzzle_id: offlineStore().get().pack!.steps[0]!.puzzle.puzzle_id };
    await open();
    expect(player.offline).toBe(false);
    mockOnline = false;
    mockRpc.mockImplementation(async () => ({ data: null, error: { message: "no connection" } }));
    expect(await giveUp()).toEqual([[true]]);
    expect(offlineStore().get().queue).toEqual([expect.objectContaining({ status: "abandoned" })]);
  });
});

describe("a hint outlives the app", () => {
  const reports = () => mockRpc.mock.calls.filter(([name]) => name === "record_hint").map(([, args]) => args);
  const close = () => act(async () => root.unmount());

  it("is reported as it is taken, with the puzzle's count so far", async () => {
    await open();
    await act(async () => player.hint());
    await act(async () => player.hint());
    expect(reports()).toEqual([
      { p_attempt_id: "attempt-1", p_hints_taken: 1 },
      { p_attempt_id: "attempt-1", p_hints_taken: 2 },
    ]);
  });

  it("is there on the next visit: one left, for nothing, and only this visit's are saved", async () => {
    stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 1 };
    await open();
    expect([player.engine?.hintCount, player.hintsLeft, player.hintKeeps]).toEqual([1, 1, 0]);
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);
    expect(savedCounters()).toMatchObject({ p_hint_count: 0, p_brush_rules: true });
  });

  it("does not follow into a replay", async () => {
    stakes = { brush_state: "solved", had_mistake: false, brush_loss: 0, hints_taken: 2 };
    await open();
    expect(player.hintsLeft).toBe(2);
    await act(async () => player.hint());
    expect(reports()).toEqual([]);
  });

  it("is told later when the report was lost", async () => {
    offlineStore().setUser("player-1");
    stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 0 };
    mockRpc.mockImplementation(async (name, args) =>
      name === "record_hint" ? { data: null, error: { message: "no connection" } } : { data: server(name, args), error: null },
    );
    await open();
    await act(async () => player.hint());
    await close();
    mockRpc.mockClear();

    await open();
    expect(player.hintsLeft).toBe(1);
    expect(reports()).toEqual([{ p_attempt_id: "attempt-1", p_hints_taken: 1 }]);
  });

  it("offline: taken, closed, opened again, solved: the queue tells of it", async () => {
    mockOnline = false;
    const p = pack();
    const step = { ...p.steps[0]!, chapter_id: CHAPTER };
    offlineStore().setUser("player-1");
    offlineStore().setPack({ ...p, steps: [{ ...step, puzzle: { ...step.puzzle, ...PUZZLE } }, ...p.steps.slice(1)] });
    await open();
    expect(player.offline).toBe(true);
    await act(async () => player.hint());
    await close();

    await open();
    expect([player.hintsLeft, player.hintKeeps]).toEqual([1, 0]);
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);
    expect(offlineStore().get().queue).toEqual([
      expect.objectContaining({ status: "completed", hintCount: 0, hintsBefore: 1, brushRules: true }),
    ]);
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

/** The puzzle from the device: the pack's first step, as this chapter's. */
function goOffline(line: typeof PUZZLE = PUZZLE) {
  mockOnline = false;
  const p = pack();
  const step = { ...p.steps[0]!, chapter_id: CHAPTER };
  offlineStore().setUser("player-1");
  offlineStore().setPack({ ...p, steps: [{ ...step, puzzle: { ...step.puzzle, ...line } }, ...p.steps.slice(1)] });
}
const close = () => act(async () => root.unmount());
const takeHint = () => act(async () => player.hint());

describe("leaving a puzzle nobody has touched (specs/040-puzzle-screen-polish)", () => {
  beforeEach(() => {
    offlineStore().setUser("player-1");
    stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 0 };
  });

  it("leaves no trace, and the same attempt is there the next time", async () => {
    await open();
    expect(player.untouched).toBe(true);
    await close();
    expect(mockRpc.mock.calls.map(([name]) => name)).toEqual(["start_puzzle_attempt"]);

    await open();
    expect([player.assignment?.attempt_id, player.untouched]).toEqual(["attempt-1", true]);
    expect(attempts).toHaveLength(1);
  });

  it("offline too: nothing in the queue, the same puzzle the next time", async () => {
    goOffline();
    await open();
    const puzzleId = player.assignment?.puzzle_id;
    expect([player.offline, player.untouched]).toEqual([true, true]);
    await close();
    expect(offlineStore().get().queue).toEqual([]);

    await open();
    expect([player.assignment?.puzzle_id, player.untouched]).toEqual([puzzleId, true]);
    expect(mockRpc).not.toHaveBeenCalled();
  });

  it("a right move, a wrong one and a hint each touch it, on the next visit too", async () => {
    for (const [line, touch] of [
      [LONG_PUZZLE, () => play("a1b1")],
      [LONG_PUZZLE, () => play("a1a2")],
      [PUZZLE, takeHint],
    ] as const) {
      deviceStore().remove("puzzle.memory.player-1");
      puzzle = line;
      attempts = [];
      await open();
      expect(player.untouched).toBe(true);
      await touch();
      expect(player.untouched).toBe(false);
      await close();
      await open();
      expect(player.untouched).toBe(false);
      await close();
    }
    await open();
  });

  it("offline a move touches it for the next visit as well", async () => {
    goOffline(LONG_PUZZLE);
    await open();
    await play("a1b1");
    await close();
    await open();
    expect(player.untouched).toBe(false);
  });

  it("the server remembers a hint or a mistake of another phone", async () => {
    stakes = { ...stakes, hints_taken: 1 };
    await open();
    expect(player.untouched).toBe(false);
  });

  it("given up, it is untouched again on its next attempt", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await play("a1b1");
    await act(async () => player.abandon(() => undefined));
    await settle(1000);
    await close();
    expect(attempts[0]?.status).toBe("abandoned");

    stakes = { ...stakes, brush_state: "lost" };
    await open();
    expect([player.assignment?.attempt_id, player.untouched]).toEqual(["attempt-2", true]);
  });
});

describe("more hints for a player who is stuck (specs/040-puzzle-screen-polish)", () => {
  const MISS = "a1a2";
  const reported = () => mockRpc.mock.calls.filter(([name]) => name === "record_hint").map(([, args]) => args.p_hints_taken);
  const solveIt = async () => {
    for (const uci of ["a1b1", "b1c1", "c1d1", "d1e1"]) await play(uci);
    await settle(5000);
  };

  beforeEach(() => {
    offlineStore().setUser("player-1");
    puzzle = LONG_PUZZLE;
    stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 0 };
  });

  it("three wrong moves without hints bring two, twice over; the server hears of the first two only", async () => {
    await open();
    await takeHint();
    await takeHint();
    for (let round = 0; round < 2; round++) {
      await play(MISS);
      await play(MISS);
      expect([player.hintsLeft, player.canHint, player.lastFeedback]).toEqual([0, false, "wrong"]);
      await play(MISS);
      expect([player.hintsLeft, player.canHint, player.lastFeedback]).toEqual([2, true, "moreHints"]);
      // They bring no brushes back and cost none.
      expect([player.hintKeeps, player.abandonLoss]).toEqual([null, { amount: 5, about: false }]);
      await takeHint();
      expect([player.lastHint, player.marks.length]).toEqual([1, 1]);
      await takeHint();
      expect([player.lastHint, player.hintsLeft]).toEqual([2, 0]);
    }
    expect(reported()).toEqual([1, 2]);

    await solveIt();
    expect(player.status).toBe("result");
    expect(savedCounters()).toMatchObject({ p_hint_count: 2, p_wrong_move_count: 6 });
  });

  it("are there after leaving halfway, and so is the way to the next ones", async () => {
    await open();
    await takeHint();
    await takeHint();
    await play(MISS);
    await play(MISS);
    await close();
    stakes = { ...stakes, had_mistake: true, hints_taken: 2 };

    await open();
    expect(player.hintsLeft).toBe(0);
    await play(MISS);
    expect(player.hintsLeft).toBe(2);
    await takeHint();
    await close();

    await open();
    expect(player.hintsLeft).toBe(1);
    await solveIt();
    // This visit took none of the puzzle's own.
    expect(savedCounters()).toMatchObject({ p_hint_count: 0 });
    expect(reported().every((count) => Number(count) <= 2)).toBe(true);
  });

  it("offline the queue hears of two at most, in one visit or two", async () => {
    goOffline(LONG_PUZZLE);
    await open();
    await takeHint();
    await takeHint();
    for (let i = 0; i < 3; i++) await play(MISS);
    await takeHint();
    await close();
    await open();
    expect(player.hintsLeft).toBe(1);
    await takeHint();
    await solveIt();
    const [queued] = offlineStore().get().queue;
    expect(queued).toMatchObject({ status: "completed", hintCount: 0, hintsBefore: 2 });
    expect(mockRpc).not.toHaveBeenCalled();
  });
});

describe("what stays to be seen", () => {
  it("a wrong move stands for about 800 ms", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await act(async () => player.onMove(drop("a1a2")));
    await settle(750);
    expect([player.interactive, player.marks.some(({ tone }) => tone === "wrong")]).toEqual([false, true]);
    await settle(100);
    expect([player.interactive, player.marks.some(({ tone }) => tone === "wrong")]).toEqual([true, false]);
  });

  it("without the effects the theme's sentence has its time before the result", async () => {
    stakes = { theme_slug: "fork" };
    await open();
    await act(async () => player.onMove(SOLUTION));
    await settle(1900);
    expect(player.status).toBe("celebrating");
    await settle(200);
    expect(player.status).toBe("result");
  });
});

describe("ten minutes without a move", () => {
  const IDLE_MS = 11 * 60_000;
  const called = (name: string) => mockRpc.mock.calls.filter(([called]) => called === name).length;
  /** The server's clock: an attempt left alone is refused, and the next start opens a new one on the same puzzle. */
  let idleSince: number;

  beforeEach(() => {
    offlineStore().setUser("player-1");
    puzzle = LONG_PUZZLE;
    stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 0 };
    idleSince = Date.now();
    mockRpc.mockImplementation(async (name, args) => {
      const idle = Date.now() - idleSince > 10 * 60_000;
      const expired = { data: null, error: { message: "attempt_expired", code: "55000" } };
      if (name === "record_wrong_move" || name === "record_puzzle_move") {
        if (idle) return expired;
        idleSince = Date.now();
        if (name === "record_wrong_move") stakes = { ...stakes, had_mistake: true };
      }
      if (name === "record_hint") stakes = { ...stakes, hints_taken: args.p_hints_taken };
      if (name === "start_puzzle_attempt" && idle) {
        for (const attempt of attempts) if (attempt.status === "started") attempt.status = "expired";
        idleSince = Date.now();
      }
      return { data: server(name, args), error: null };
    });
  });

  /** The same puzzle, new attempt: the opponent has moved again and it is the player's turn. */
  function expectStartedOver() {
    expect(attempts).toEqual([
      expect.objectContaining({ id: "attempt-1", status: "expired" }),
      expect.objectContaining({ id: "attempt-2", status: "started" }),
    ]);
    expect(player.status).toBe("playing");
    expect(player.interactive).toBe(true);
    expect(player.restarted).toBe(true);
    expect(player.engine).toMatchObject({ phase: "player", ply: 0, lastMove: { from: "g8", to: "g7" } });
    expect(mockSounds[mockSounds.length - 1]).toBe("opponent:move");
    // Nothing is saved, so nothing is lost.
    expect(called("save_puzzle_attempt")).toBe(0);
  }

  it("a move the server refuses starts the puzzle over, and it can be solved", async () => {
    await open();
    await play("a1b1");
    await settle(IDLE_MS);
    await play("b1c1");
    expectStartedOver();

    for (const uci of ["a1b1", "b1c1", "c1d1", "d1e1"]) await play(uci);
    expect(player.status).toBe("result");
    expect(attempts[1]).toMatchObject({ status: "completed" });
  });

  it("the mistakes and hints before it are not forgotten, the refused move's included", async () => {
    await open();
    await act(async () => player.hint());
    await settle(IDLE_MS);
    await play("a1a2");
    expectStartedOver();
    // One hint is gone, and the wrong move the server did not take is told on the new attempt.
    expect(player.hintsLeft).toBe(1);
    expect(player.hintKeeps).toBeNull();
    expect(mockRpc).toHaveBeenCalledWith("record_wrong_move", { p_attempt_id: "attempt-2" });
  });

  it("starts over when the app comes back to the front, too", async () => {
    const listeners: ((state: AppStateStatus) => void)[] = [];
    const listen = jest.spyOn(AppState, "addEventListener").mockImplementation(((_event: string, listener: (state: AppStateStatus) => void) => {
      listeners.push(listener);
      return { remove: () => listeners.splice(listeners.indexOf(listener), 1) };
    }) as never);
    await open();
    await play("a1b1");
    await act(async () => listeners.forEach((listener) => listener("background")));
    await settle(IDLE_MS);
    expect(attempts).toHaveLength(1);

    await act(async () => listeners.forEach((listener) => listener("active")));
    await settle(1000);
    expectStartedOver();
    // Not mockRestore: jest-expo's AppState is a mock already, and would be left without an implementation.
    listen.mockImplementation((() => ({ remove: () => undefined })) as never);
  });
});

describe("with the board effects on", () => {
  it("publishes the moments and saves the same counters as without them", async () => {
    await open();
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);
    const plain = savedCounters();
    await act(async () => root.unmount());

    effectsOn = true;
    const moments: (readonly BoardEvent[])[] = [];
    await open((moment) => moments.push(moment));
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);

    expect(savedCounters()).toEqual(plain);
    expect(moments.map((moment) => moment.map((event) => event.type))).toEqual([
      // The setup move, then the mate.
      ["move"],
      ["move", "check", "correct", "theme", "solved", "resign"],
    ]);
  });

  it("the result waits for the celebration, the save does not", async () => {
    effectsOn = true;
    await open();
    await act(async () => player.onMove(SOLUTION));
    await settle(1000);

    expect(attempts).toEqual([expect.objectContaining({ id: "attempt-1", status: "completed" })]);
    expect(player.status).toBe("celebrating");
    expect(player.interactive).toBe(false);

    await settle(CELEBRATION_MS - 1000);
    expect(player.status).toBe("result");
  });

  it("skipping the celebration shows the result at once and clears the board", async () => {
    effectsOn = true;
    const moments: (readonly BoardEvent[])[] = [];
    await open((moment) => moments.push(moment));
    await act(async () => player.onMove(SOLUTION));
    await settle(1000);

    await act(async () => player.skipCelebration());
    expect(player.status).toBe("result");
    expect(moments[moments.length - 1]).toEqual([{ type: "reset", at: 0 }]);
  });

  it("without the effects there is no celebration", async () => {
    await open();
    await act(async () => player.onMove(SOLUTION));
    await settle(1000);
    expect(player.status).toBe("result");
  });
});

describe("sounds", () => {
  it("the mate plays the victory only, not the check", async () => {
    await open();
    await act(async () => player.onMove(SOLUTION));
    await settle(5000);

    expect(mockSounds).toEqual(["opponent:move", "solved"]);
  });

  it("the third right move in a row plays the combo", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await play("a1b1");
    await play("b1c1");
    await play("c1d1");
    await play("d1e1");

    expect(mockSounds).toEqual([
      "opponent:move",
      "correct:move",
      "opponent:move",
      "correct:move",
      "opponent:move",
      "correct:combo",
      "opponent:move",
      "solved",
    ]);
  });

  it("a wrong move plays its own sound and starts the combo again", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await play("a1b1");
    await play("b1b2");
    await play("b1c1");
    await play("c1d1");

    expect(mockSounds).toEqual([
      "opponent:move",
      "correct:move",
      "opponent:move",
      "wrong",
      "correct:move",
      "opponent:move",
      // Two in a row since the mistake: no combo yet.
      "correct:move",
      "opponent:move",
    ]);
  });

  it("a tapped piece sounds when it lands", async () => {
    puzzle = LONG_PUZZLE;
    await open();
    await act(async () => player.onMove({ ...drop("a1b1"), slideMs: 200 }));
    expect(mockSounds).toEqual(["opponent:move"]);

    await settle(200);
    expect(mockSounds).toEqual(["opponent:move", "correct:move"]);
  });
});
