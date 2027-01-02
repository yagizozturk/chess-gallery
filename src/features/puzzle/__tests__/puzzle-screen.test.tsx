import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Square } from "chess.js";
import type * as React from "react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "test-renderer";

import type { Journey } from "@/api/types";
import type { MentorStatus } from "@/features/puzzle/mentor/mentor";
import type { BoardMove } from "@/features/puzzle/board/gallery-board";
import type { Uci } from "@/features/puzzle/engine/uci";
import { RULES } from "@/features/titles/__tests__/rules-fixture";
import { deviceStore } from "@/lib/kv-store";
import "@/i18n";

import PuzzleScreen from "../../../../app/puzzle/[chapterId]";

// The puzzle screen (specs/040-puzzle-screen-polish): what it says and when, and how it is left. The board and
// the Master are stand-ins; the player, its timing and the "give up?" card are the app's own.

const mockRpc = jest.fn<(name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args) },
}));
jest.mock("@/lib/analytics", () => ({ track: () => undefined }));
jest.mock("@/lib/network", () => ({ isOnline: () => true, useOnline: () => true, recheckOnline: async () => true }));
jest.mock("@/features/offline/sync", () => ({ syncNow: () => Promise.resolve() }));
jest.mock("expo-crypto", () => ({ randomUUID: () => "00000000-0000-4000-8000-000000000000" }));
jest.mock("@/features/auth/auth-provider", () => ({ useAuth: () => ({ status: "signed-in", session: { user: { id: "player-1" } } }) }));
jest.mock("@/api/profile", () => ({ useProfile: () => ({ data: undefined }), useRating: () => ({ data: undefined }) }));
let mockJourney: Journey;
jest.mock("@/features/offline/use-play-journey", () => ({ usePlayJourney: () => ({ data: mockJourney, pendingSync: false }) }));
jest.mock("@/features/basics/use-basics", () => ({ useBasicsGiven: () => ({ painting: false, piece: false }) }));
const mockSetback = jest.fn();
jest.mock("@/features/review/review", () => ({ noteSetback: () => mockSetback() }));

const mockRouter = { back: jest.fn(), replace: jest.fn(), push: jest.fn() };
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ chapterId: "a2", sectionId: "a" }),
}));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
});
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { __esModule: true, default: { View } };
});
jest.mock("@/components/popup-motion", () => ({ popupEntering: undefined }));

type BoardProps = { fen: string; interactive: boolean; onMove: (move: BoardMove) => void };
let mockBoard: BoardProps | null = null;
jest.mock("@/features/puzzle/board/gallery-board", () => {
  const { forwardRef, useImperativeHandle } = jest.requireActual<typeof React>("react");
  return {
    GalleryBoard: forwardRef(function Board(props: BoardProps, ref) {
      mockBoard = props;
      useImperativeHandle(ref, () => ({ reset: () => undefined, playMove: async () => true }));
      return null;
    }),
  };
});
let mockBubble: MentorStatus;
jest.mock("@/features/puzzle/mentor/mentor", () => ({
  Mentor: ({ status }: { status: MentorStatus }) => {
    mockBubble = status;
    return null;
  },
}));
jest.mock("@/features/puzzle/voice/use-master-voice", () => ({ useMasterVoice: () => null }));
jest.mock("@/features/puzzle/board/use-board-feedback", () => {
  const feedback = { opponentMoved: () => undefined, correct: () => undefined, wrong: () => undefined, hint: () => undefined, solved: () => undefined };
  return { useBoardFeedback: () => feedback };
});
jest.mock("@/features/puzzle/board/effects/board-layers", () => ({ BoardOverEffects: () => null, BoardUnderEffects: () => null }));
jest.mock("@/features/puzzle/board/effects/board-stage", () => ({ BoardStage: ({ children }: { children: ReactNode }) => children }));
jest.mock("@/features/puzzle/board/effects/use-effect-haptics", () => ({ useEffectHaptics: () => undefined }));
jest.mock("@/features/settings/board-effects-setting", () => ({ useBoardEffects: () => false }));
jest.mock("@/features/settings/coordinates-setting", () => ({ useCoordinatesShown: () => true }));
jest.mock("@/features/settings/board-theme-setting", () => ({ useBoardTheme: () => ({ frame: "#000", frameEdge: "#000", dark: "#000" }) }));
jest.mock("@/features/offline/offline-banner", () => ({ OfflineBanner: () => null }));
jest.mock("@/features/map/top-bar", () => ({ TOP_BAR_HEIGHT: 50, TopBar: ({ leading }: { leading: ReactNode }) => leading }));
type MockButton = { title: string; onPress: () => void; disabled?: boolean; note?: string };
/** A button as its title, "(off)" when it takes no press. (A declaration: the mocks run before this line.) */
function mockButton({ title, onPress, disabled, note }: MockButton) {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return (
    <Text testID="button" onPress={disabled ? undefined : onPress} accessibilityLabel={disabled ? `${title} (off)` : title}>
      {title} {note}
    </Text>
  );
}
jest.mock("@/components/back-button", () => ({ BackButton: ({ onPress }: { onPress: () => void }) => mockButton({ title: "back", onPress }) }));
jest.mock("@/components/button", () => ({ Button: (props: MockButton) => mockButton(props) }));
jest.mock("@/components/card", () => ({ MODAL_EDGE: {}, Card: ({ children }: { children: ReactNode }) => children }));
jest.mock("@/features/puzzle/puzzle-ui", () => ({ PuzzleButton: (props: MockButton) => mockButton(props), Sparkle: () => null }));
let mockResult: { visible: boolean; onContinue: () => void; onPlayAgain: () => void };
jest.mock("@/features/puzzle/puzzle-result", () => ({
  PuzzleResult: (props: typeof mockResult) => {
    mockResult = props;
    return null;
  },
}));
/** The full screens after the result: the ones on the screen now, by their name. */
type MockAfter = { visible?: boolean; onContinue: () => void };
const mockAfter: Record<string, () => void> = {};
function mockScreen(name: string, { visible = true, onContinue }: MockAfter) {
  const { useEffect } = jest.requireActual<typeof React>("react");
  useEffect(() => {
    if (!visible) return;
    mockAfter[name] = onContinue;
    return () => {
      delete mockAfter[name];
    };
  });
  return null;
}
jest.mock("@/features/puzzle/day-streak", () => ({ DayStreakScreen: (props: MockAfter) => mockScreen("day", props) }));
jest.mock("@/features/puzzle/puzzle-streak", () => ({ PuzzleStreakScreen: (props: MockAfter) => mockScreen("puzzle", props) }));
jest.mock("@/features/titles/title-celebration", () => ({ TitleCelebration: (props: MockAfter) => mockScreen("title", props) }));
const mockNews = jest.fn();
jest.mock("@/features/puzzle/streak-news", () => ({ setStreakNews: (news: unknown) => mockNews(news) }));
const mockDrop = jest.fn();
jest.mock("@/features/map/brush-drop", () => ({ expectBrushDrop: (...args: unknown[]) => mockDrop(...args) }));

// A fork in two moves, a move of the other side between them.
const PUZZLE = { start_fen: "6k1/6pp/p1N2p2/1pP2bP1/5P2/8/PPP5/3K4 b - - 1 28", setup_move: "f6g5", moves: "c6e7 g8f7 e7f5" };
const ASSIGNED = { attempt_id: "attempt-1", puzzle_id: "puzzle-1", puzzle_type: "tactic", ...PUZZLE, started_at: null, theme_slug: "fork", theme_title: "Fork" };

let stakes: Record<string, unknown>;
/** What save_puzzle_attempt answers; null: it fails. */
let saved: Record<string, unknown> | null;
/** Holds start_puzzle_attempt back until it is called; null: it answers at once. */
let release: (() => void) | null;
let root: Root;
let client: QueryClient;

const wait = (ms: number) => act(async () => void (await jest.advanceTimersByTimeAsync(ms)));
async function open() {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <PuzzleScreen />
      </QueryClientProvider>,
    );
  });
  await wait(1100);
}

type Node = { props: Record<string, unknown>; children: (Node | string)[] };
function nodes(node: unknown = root.container): Node[] {
  if (typeof node === "string") return [];
  const found = node as Node;
  return [found, ...found.children.flatMap(nodes)];
}
/** Everything on the screen or told to a screen reader, the bubble too. */
const said = () =>
  [mockBubble?.text, ...nodes().flatMap((node) => [node.props.accessibilityLabel, ...node.children.filter((child) => typeof child === "string")])].join(" ");
const buttons = () => [...new Set(nodes().filter(({ props }) => props.testID === "button").map(({ props }) => props.accessibilityLabel))];
const hint = () => buttons().find((label) => /hint/i.test(String(label)));
/** Presses what is found: as a touch ends on it. */
async function press(find: (node: Node) => boolean) {
  const node = nodes().find((one) => find(one) && (typeof one.props.onClick === "function" || typeof one.props.onPress === "function"));
  if (!node) throw new Error(`nothing to press among ${buttons().join(", ")}`);
  await act(async () => void ((node.props.onPress ?? node.props.onClick) as (event: unknown) => void)({ currentTarget: null, target: null, stopPropagation: () => undefined }));
  await wait(0);
}
const pressButton = (title: string | RegExp) =>
  press(({ props }) => props.testID === "button" && (typeof title === "string" ? props.accessibilityLabel === title : title.test(String(props.accessibilityLabel))));
const asks = () => said().includes("Give up this puzzle?");

/** The player's move, dropped on its square. (Without the effects nobody reads the position before it.) */
async function move(uci: Uci, settled = 1200) {
  await act(async () => mockBoard!.onMove({ from: uci.slice(0, 2) as Square, to: uci.slice(2, 4) as Square, uci, fenBefore: "", slideMs: 0 }));
  await wait(settled);
}
const called = (name: string) => mockRpc.mock.calls.filter(([one]) => one === name).length;

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  deviceStore().remove("puzzle.memory.player-1");
  // The player has solved a puzzle before: not the first one, which greets.
  const chapters = [
    { chapter_id: "a1", order_index: 1, type: "tactic", is_final: false, completed: true },
    { chapter_id: "a2", order_index: 2, type: "tactic", is_final: false, completed: false },
  ];
  mockJourney = {
    sections: [{ section_id: "a", total_tiles: 9, tiles_open: 1, tiles: [{ tile_index: 0, url: null }], chapters }],
    player: { coins: 500, clean_streak: 0, day_streak: 0 },
    brush_rules: RULES,
  } as unknown as Journey;
  stakes = { brush_state: "open", had_mistake: false, brush_loss: 5, hints_taken: 0 };
  saved = { attempt_id: "attempt-1", revealed_tile_index: 1 };
  release = null;
  mockBoard = null;
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  mockRpc.mockImplementation(async (name) => {
    if (name === "start_puzzle_attempt") return { data: [{ ...ASSIGNED, ...stakes }], error: null };
    if (name === "save_puzzle_attempt") return saved ? { data: saved, error: null } : { data: null, error: { message: "server error" } };
    return { data: null, error: null };
  });
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  jest.useRealTimers();
});

describe("the hint button", () => {
  it("waits as a plain Hint while the puzzle loads", async () => {
    mockRpc.mockImplementation((name) =>
      name === "start_puzzle_attempt"
        ? new Promise((resolve) => (release = () => resolve({ data: [{ ...ASSIGNED, ...stakes }], error: null })))
        : Promise.resolve({ data: null, error: null }),
    );
    await open();
    expect(hint()).toBe("Hint (off)");
    await act(async () => release!());
    await wait(1100);
    expect(hint()).toBe("Hint · 2 left");
  });

  it("says that none is left once both are taken, and offers two more after three wrong moves", async () => {
    await open();
    await pressButton(/^Hint/);
    expect([mockBubble.text, hint()]).toEqual(["Look at this piece.", "Hint · 1 left"]);
    await pressButton(/^Hint/);
    expect([mockBubble.text, hint()]).toEqual(["Move it here.", "No hints left (off)"]);
    for (let i = 0; i < 3; i++) await move("c6d8");
    expect([mockBubble.text, hint()]).toEqual(["Here are 2 more hints. You can do this!", "Hint · 2 left"]);
  });
});

describe("the theme", () => {
  it("is nowhere on the screen until the puzzle is solved; then the bubble says it", async () => {
    await open();
    expect(said()).toMatch(/Moves 0\/2/);
    expect(said()).not.toMatch(/fork/i);
    await pressButton(/^Hint/);
    expect(said()).not.toMatch(/fork/i);
    await move("c6d8");
    expect(said()).not.toMatch(/fork/i);
    await move("c6e7");
    expect(said()).toMatch(/Moves 1\/2/);
    expect(said()).not.toMatch(/fork/i);

    await move("e7f5", 1500);
    expect(mockBubble).toMatchObject({ text: "Solved! That was a fork.", keep: true });
    expect(mockResult.visible).toBe(false);
    await wait(1000);
    expect(mockResult.visible).toBe(true);
  });
});

describe("leaving", () => {
  it("an untouched puzzle: to the map at once, nothing saved", async () => {
    await open();
    await pressButton("back");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect([asks(), called("save_puzzle_attempt"), mockSetback.mock.calls.length]).toEqual([false, 0, 0]);
  });

  it("after a move it asks, with what it costs; Keep playing goes on", async () => {
    await open();
    await move("c6e7");
    await pressButton("back");
    expect(asks()).toBe(true);
    expect(said()).toMatch(/5/);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await pressButton("Keep playing");
    expect([asks(), called("save_puzzle_attempt")]).toEqual([false, 0]);
  });

  it("after a hint it asks; a tap beside the card and Android's back keep playing", async () => {
    await open();
    await pressButton(/^Hint/);
    await pressButton("back");
    expect(asks()).toBe(true);
    await press(({ props }) => props.testID === "give-up-backdrop");
    expect(asks()).toBe(false);

    await pressButton("back");
    const modal = nodes().find(({ props }) => typeof props.onRequestClose === "function");
    await act(async () => (modal!.props.onRequestClose as () => void)());
    expect([asks(), called("save_puzzle_attempt")]).toEqual([false, 0]);
  });

  const giveUp = async () => {
    await open();
    await move("c6d8");
    await pressButton("back");
    await pressButton("Give up");
    await wait(1000);
    expect(mockRpc).toHaveBeenCalledWith("save_puzzle_attempt", expect.objectContaining({ p_status: "abandoned" }));
    expect([asks(), mockResult.visible, mockRouter.back.mock.calls.length]).toEqual([false, false, 1]);
    expect(mockSetback).toHaveBeenCalled();
  };

  it("Give up ends the attempt and goes to the map, where the brushes count down", async () => {
    saved = { attempt_id: "attempt-1", revealed_tile_index: null, coins: { total: 0, lost: 5, outcome: "loss" }, balance: { before: 500, after: 495 } };
    await giveUp();
    expect(mockDrop.mock.calls).toEqual([["player-1", 500]]);
  });

  it("the save failed: to the map as well, the brushes as they were", async () => {
    saved = null;
    await giveUp();
    expect(mockDrop).not.toHaveBeenCalled();
  });

  it("a puzzle touched on an earlier visit asks, too", async () => {
    stakes = { ...stakes, had_mistake: true };
    await open();
    await pressButton("back");
    expect(asks()).toBe(true);
  });
});

describe("after the result (specs/041-result-polish)", () => {
  /** A clean solve: a streak of `streak`, the day's first with `days`, a new title, the painting's last tile. */
  const solve = async ({ streak = 1, days = 0, title = false, done = false }) => {
    saved = {
      attempt_id: "attempt-1",
      revealed_tile_index: 1,
      clean: true,
      rated: true,
      section_completed: done,
      coins: { total: 10, outcome: "gain" },
      balance: title ? { before: 445, after: 455 } : { before: 460, after: 470 },
      streak: { current: streak, best: streak },
      day_streak: days > 0 ? { count: days, first_today: true, today: 0, week: [true] } : null,
    };
    await open();
    await move("c6e7");
    await move("e7f5", 4000);
    expect(mockResult.visible).toBe(true);
  };
  const finish = (how: "onContinue" | "onPlayAgain" = "onContinue") => act(async () => mockResult[how]());
  const shown = () => Object.keys(mockAfter);
  const goOn = () => act(async () => Object.values(mockAfter)[0]!());

  it("nothing to tell: to the map at once", async () => {
    await solve({});
    await finish();
    expect([shown(), mockRouter.back.mock.calls.length, mockNews.mock.calls]).toEqual([[], 1, []]);
  });

  it("everything at once: only the new title, then the map; the day streak waits for it there", async () => {
    await solve({ streak: 10, days: 3, title: true });
    await finish();
    expect([shown(), mockRouter.back.mock.calls.length]).toEqual([["title"], 0]);
    await goOn();
    expect([shown(), mockRouter.back.mock.calls.length, mockNews.mock.calls]).toEqual([[], 1, [[{ kind: "day", count: 3 }]]]);
  });

  it("two streaks: the day's screen, the puzzles' toast", async () => {
    await solve({ streak: 10, days: 3 });
    await finish();
    expect(shown()).toEqual(["day"]);
    await pressButton("back");
    expect([shown(), mockRouter.back.mock.calls.length, mockNews.mock.calls]).toEqual([[], 1, [[{ kind: "puzzle", count: 10 }]]]);
  });

  it("the painting's last tile: no streak screen, but a new title is never lost", async () => {
    await solve({ streak: 10, days: 3, done: true });
    await finish();
    expect([shown(), mockRouter.back.mock.calls.length, mockNews.mock.calls]).toEqual([[], 1, [[{ kind: "day", count: 3 }]]]);
  });
  it("the painting's last tile with a new title shows the title", async () => {
    await solve({ title: true, done: true });
    await finish();
    expect(shown()).toEqual(["title"]);
    await goOn();
    expect([shown(), mockRouter.back.mock.calls.length, mockNews.mock.calls]).toEqual([[], 1, []]);
  });

  it("Play again comes after the screen", async () => {
    await solve({ streak: 5 });
    await finish("onPlayAgain");
    expect([shown(), mockRouter.replace.mock.calls.length]).toEqual([["puzzle"], 0]);
    await goOn();
    expect([shown(), mockRouter.replace.mock.calls.length, mockRouter.back.mock.calls.length]).toEqual([[], 1, 0]);
  });
});
