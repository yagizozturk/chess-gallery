import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot, type Root } from "test-renderer";

import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import { usePuzzlePlayer } from "@/features/puzzle/use-puzzle-player";

// The puzzle player against a fake server that hands out attempts like private.assign_puzzle: the
// chapter's started attempt if there is one, a new one otherwise. Checks how many attempts one visit
// to a puzzle leaves behind.

type Attempt = { id: string; status: string; started_at: string | null };

const mockRpc = jest.fn<(name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args) },
}));
jest.mock("@/features/puzzle/board/use-board-feedback", () => {
  const feedback = { opponentMoved() {}, correct() {}, wrong() {}, hint() {}, solved() {} };
  return { useBoardFeedback: () => feedback };
});

const CHAPTER = "chapter-1";
// Mate in one after the setup move.
const PUZZLE = { start_fen: "6k1/p4ppp/8/8/8/8/8/3RR1K1 b - - 0 1", setup_move: "a7a6", moves: "e1e8" };
const SOLUTION: BoardMove = { from: "e1", to: "e8", uci: "e1e8", fenBefore: "6k1/5ppp/p7/8/8/8/8/3RR1K1 w - - 0 2", slideMs: 0 };

let attempts: Attempt[];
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
  return [{ attempt_id: attempt.id, puzzle_id: "puzzle-1", puzzle_type: "tactic", ...PUZZLE, started_at: attempt.started_at }];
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
      return { attempt_id: attempt.id, revealed_tile_index: 0 };
    }
    default:
      return null;
  }
}

function Player() {
  player = usePuzzlePlayer(CHAPTER);
  return null;
}

/** Lets timers, requests and renders settle. */
async function settle(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

async function open() {
  root = createRoot();
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <Player />
      </QueryClientProvider>,
    );
  });
  await settle(50);
  await act(async () => player.onBoardReady());
  await settle(1000);
}

beforeEach(() => {
  jest.useFakeTimers();
  attempts = [];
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
