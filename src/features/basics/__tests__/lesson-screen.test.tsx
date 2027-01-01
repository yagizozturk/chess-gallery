import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Square } from "chess.js";
import * as React from "react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "test-renderer";

import type { GalleryBoardHandle } from "@/features/puzzle/board/gallery-board";
import { LESSON_BOARD_RULES } from "@/features/basics/lesson-board";
import { lessonFen, startLesson } from "@/features/basics/lesson-game";
import { LESSONS } from "@/features/basics/lessons";
import { basicsStore } from "@/features/basics/store";
import { takePendingReveal } from "@/features/puzzle/pending-reveal";
import { parseUci, toUci, type Uci } from "@/features/puzzle/engine/uci";
import "@/i18n";

import LessonScreen from "../../../../app/lesson/[lessonId]";

// The lessons played on their real screen (specs/038-learn-the-basics): the board, the Master and everything
// that is only drawn are stand-ins; the lesson, its timing, its tile, the saved progress and the events are
// the app's own.

const PLAYER = "player-1";
const NAME = /great wave|kanagawa|hokusai|fuji/i;
const ids = LESSONS.map(({ id }) => id);

// ---- The server: every call is written down ---------------------------------------------------------

const mockRpc = jest.fn<(name: string, args: unknown) => Promise<{ data: unknown; error: null }>>();
const mockTables = jest.fn<(table: string) => void>();
let mockRows: Record<string, unknown> = {};
jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (name: string, args: unknown) => mockRpc(name, args),
    from: (table: string) => {
      mockTables(table);
      const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: mockRows[table] ?? null, error: null }) };
      return query;
    },
  },
}));
jest.mock("@/features/auth/auth-provider", () => ({ useAuth: () => ({ status: "signed-in", session: { user: { id: "player-1" } } }) }));

const mockTrack = jest.fn<(event: string, properties: Record<string, unknown>) => void>();
jest.mock("@/lib/analytics", () => ({ track: (event: string, properties: Record<string, unknown>) => mockTrack(event, properties) }));

// ---- The way around -----------------------------------------------------------------------------------

let mockLessonId = "rook-1";
const mockRouter = { canGoBack: () => true, back: jest.fn(), replace: jest.fn(), push: jest.fn() };
const mockRedirect = jest.fn<(href: unknown) => void>();
/** The screen's slide in is over. */
let mockArrive: () => void = () => undefined;
const mockNavigation = {
  addListener: (event: string, listener: () => void) => {
    if (event === "transitionEnd") mockArrive = listener;
    return () => undefined;
  },
};
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useLocalSearchParams: () => ({ lessonId: mockLessonId }),
  useNavigation: () => mockNavigation,
  Redirect: ({ href }: { href: unknown }) => {
    mockRedirect(href);
    return null;
  },
}));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("react-native-safe-area-context", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) };
});

// ---- The board and the Master ------------------------------------------------------------------------

type BoardProps = {
  fen: string;
  interactive: boolean;
  marks: { square: string; tone: string }[];
  underlay: ReactNode;
  overlay: ReactNode;
  onMove: (move: { from: string; to: string; uci: Uci; fenBefore: string; slideMs: number }) => void;
};
const mockBoard = {
  props: null as BoardProps | null,
  fen: "",
  resets: [] as { fen: string; slideBack?: { from: string; to: string } }[],
  replies: [] as Uci[],
};
jest.mock("@/features/puzzle/board/gallery-board", () => {
  const { forwardRef, useImperativeHandle, useState } = jest.requireActual<typeof React>("react");
  return {
    GalleryBoard: forwardRef<GalleryBoardHandle, BoardProps>(function Board(props, ref) {
      useState(() => {
        mockBoard.fen = props.fen;
      });
      mockBoard.props = props;
      useImperativeHandle(ref, () => ({
        reset: (fen, options) => {
          mockBoard.fen = fen;
          mockBoard.resets.push({ fen, slideBack: options?.slideBack });
        },
        playMove: async (uci) => {
          mockBoard.replies.push(uci);
          mockBoard.fen = mockRules().applyMove(mockBoard.fen, uci)!.fen;
          return true;
        },
      }));
      return (
        <>
          {props.underlay}
          {props.overlay}
        </>
      );
    }),
  };
});
const mockRules = () => LESSON_BOARD_RULES;

let mockBubble = { text: "", tone: "" };
jest.mock("@/features/puzzle/mentor/mentor", () => ({
  Mentor: ({ status }: { status: typeof mockBubble }) => {
    mockBubble = status;
    return null;
  },
}));
const mockSounds: string[] = [];
jest.mock("@/features/puzzle/board/use-board-feedback", () => {
  const feedback = {
    correct: (sound: string) => mockSounds.push(sound),
    opponentMoved: () => mockSounds.push("reply"),
    wrong: () => mockSounds.push("wrong"),
    solved: () => mockSounds.push("solved"),
  };
  return { useBoardFeedback: () => feedback };
});

// Nothing moves here: the library's own mock wants the native side.
let mockStill = false;
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const easing = new Proxy({}, { get: () => () => undefined });
  return {
    __esModule: true,
    default: { View, createAnimatedComponent: (component: unknown) => component },
    Easing: easing,
    FadeIn: { duration: () => undefined },
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => mockStill,
    useSharedValue: (value: number) => ({ get: () => value, set: () => undefined }),
    withTiming: (value: number) => value,
  };
});

// ---- What is only drawn: the props it got, while it is on the screen --------------------------------------

const mockShown = new Map<string, Record<string, unknown>[]>();
/** A part that draws nothing and is listed while it is there. (A declaration: the mocks run before this line.) */
function mockPart(name: string) {
  return function Part(props: Record<string, unknown>) {
    const { useEffect } = jest.requireActual<typeof React>("react");
    useEffect(() => {
      const all = mockShown.get(name) ?? [];
      mockShown.set(name, all);
      all.push(props);
      return () => {
        all.splice(all.indexOf(props), 1);
      };
    });
    return null;
  };
}
jest.mock("@/features/basics/lesson-marks", () => ({
  ...Object.fromEntries(
    ["AttackedSquare", "GlowingTarget", "KnightTrace", "LessonArrowMark", "LitSquares", "PaintTrail", "PromotionLight", "Stars"].map((name) => [name, mockPart(name)]),
  ),
  litUntilMs: () => 0,
}));
jest.mock("@/features/puzzle/board/effects/board-stage", () => ({ BoardStage: ({ children }: { children: ReactNode }) => children }));
jest.mock("@/features/puzzle/board/effects/parts/capture-burst", () => ({ CaptureBurst: () => null }));
jest.mock("@/features/puzzle/board/effects/parts/check-effects", () => ({ CheckBeams: () => null, CheckPulse: () => null }));
jest.mock("@/features/puzzle/board/effects/parts/move-effects", () => ({ LandGlow: () => null, LightColumn: () => null, MoveTrail: () => null }));
jest.mock("@/features/puzzle/board/effects/use-effect-haptics", () => ({ useEffectHaptics: () => undefined }));
jest.mock("@/features/basics/piece-icon", () => ({ PIECE_ICONS: new Proxy({}, { get: () => () => null }) }));
jest.mock("@/features/map/tile-mosaic", () => ({ TileMosaic: mockPart("TileMosaic") }));
jest.mock("@/components/confetti", () => ({ Confetti: mockPart("Confetti") }));
jest.mock("expo-audio", () => ({ useAudioPlayer: () => ({ seekTo: async () => undefined, play: () => undefined }) }));
jest.mock("expo-haptics", () => ({ impactAsync: async () => undefined, ImpactFeedbackStyle: {} }));
jest.mock("@/components/screen-header", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { ScreenHeader: ({ title, onBack }: { title: string; onBack: () => void }) => <Text testID="back" onPress={onBack}>{title}</Text> };
});
jest.mock("@/features/puzzle/puzzle-ui", () => {
  const { Text } = jest.requireActual<typeof import("react-native")>("react-native");
  return { PuzzleButton: ({ title, onPress }: { title: string; onPress: () => void }) => <Text testID="next" onPress={onPress}>{title}</Text> };
});

let mockEffects = true;
jest.mock("@/features/settings/board-effects-setting", () => ({ useBoardEffects: () => mockEffects }));
jest.mock("@/features/settings/coordinates-setting", () => ({ useCoordinatesShown: () => true }));
jest.mock("@/features/settings/sound-setting", () => ({ useSoundEnabled: () => true }));
jest.mock("@/features/settings/board-theme-setting", () => ({ useBoardTheme: () => ({ frame: "#000", frameEdge: "#000" }) }));

// ---- Playing ------------------------------------------------------------------------------------------

let root: Root;
let client: QueryClient;

async function wait(ms: number) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

/** The screen is pushed; it slides in until `arrive`. */
async function push(lessonId: string) {
  mockLessonId = lessonId;
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <LessonScreen />
      </QueryClientProvider>,
    );
  });
}
const arrive = () => act(async () => mockArrive());

async function open(lessonId: string) {
  await push(lessonId);
  await arrive();
  await wait(1000);
}

/** The player's hand: the piece slides there and the lesson answers. */
async function move(uci: Uci) {
  const { from, to } = parseUci(uci);
  const fenBefore = mockBoard.fen;
  expect(mockBoard.props!.interactive).toBe(true);
  expect(LESSON_BOARD_RULES.decideMove(fenBefore, from, to)).toEqual({ kind: "move", uci });
  await act(async () => {
    mockBoard.fen = LESSON_BOARD_RULES.applyMove(fenBefore, uci)!.fen;
    mockBoard.props!.onMove({ from, to, uci, fenBefore, slideMs: 200 });
  });
  await wait(1500);
}

const byId = (testID: string) => root.container.queryAll(({ props }) => props.testID === testID && typeof props.onPress === "function");
const next = () => byId("next")[0] ?? null;

async function press(testID: string) {
  const [button] = byId(testID);
  await act(async () => (button!.props.onPress as () => void)());
  await wait(0);
}

/** The phone lays the screen out: what waits for its size appears. */
async function layOut() {
  await act(async () => {
    for (const { props } of root.container.queryAll(({ props }) => typeof props.onLayout === "function")) {
      (props.onLayout as (event: unknown) => void)({ nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 300 } } });
    }
  });
}

/** A lesson from its first move to its tile. */
async function solve(index: number) {
  for (const uci of LESSONS[index]!.solution) await move(uci);
  await wait(1500);
  await layOut();
}

/** A move the piece that should go cannot make. */
function impossible(index: number): Uci {
  const { from } = parseUci(LESSONS[index]!.solution[0]!);
  const legal = LESSON_BOARD_RULES.legalTargets(mockBoard.fen, from).map(({ square }) => square);
  const squares = [..."abcdefgh"].flatMap((file) => [..."12345678"].map((row) => `${file}${row}` as Square));
  const to = squares.find((square) => square !== from && !legal.includes(square) && LESSON_BOARD_RULES.decideMove(mockBoard.fen, from, square).kind === "move");
  return toUci({ from, to: to! });
}

/** Every text on the screen, and every label read aloud. */
function words(): string[] {
  const texts: string[] = [mockBubble.text];
  const read = (node: (typeof root.container.children)[number]) => {
    if (typeof node === "string") {
      texts.push(node);
      return;
    }
    if (typeof node.props.accessibilityLabel === "string") texts.push(node.props.accessibilityLabel);
    node.children.forEach(read);
  };
  root.container.children.forEach(read);
  return texts;
}
const screen = () => words().join(" ").replace(/\s+/g, " ");
const shown = (name: string) => mockShown.get(name) ?? [];
const eventsOf = (name: string) => mockTrack.mock.calls.filter(([event]) => event === name).map(([, properties]) => properties);

beforeEach(() => {
  jest.useFakeTimers();
  mockRpc.mockReset().mockResolvedValue({ data: null, error: null });
  mockTables.mockReset();
  mockTrack.mockReset();
  mockRedirect.mockReset();
  mockRouter.back.mockReset();
  mockRows = {};
  mockEffects = true;
  mockStill = false;
  mockSounds.length = 0;
  mockBoard.resets = [];
  mockBoard.replies = [];
  takePendingReveal();
  basicsStore().forget(PLAYER);
  basicsStore().choose(PLAYER);
  client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, staleTime: Infinity } } });
  client.setQueryData(["profile", PLAYER], { id: PLAYER, display_name: "Brave Monet", start_level: "beginner" });
  client.setQueryData(["rating", PLAYER], 600);
  root = createRoot();
});

afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  jest.useRealTimers();
});

describe("the 24 lessons, one after the other", () => {
  it("all end with their own solution, each opens its own tile, and Next leads to the next one", async () => {
    await open("rook-1");
    const tiles: number[] = [];
    for (const [index, lesson] of LESSONS.entries()) {
      expect(mockBubble.text).toBe(lesson.bubble);
      expect(mockBoard.fen).toBe(lessonFen(startLesson(lesson)));
      expect(next()).toBeNull();
      expect(screen()).not.toMatch(NAME);

      await solve(index);
      expect({ lesson: lesson.id, done: basicsStore().get(PLAYER)?.done }).toEqual({ lesson: lesson.id, done: ids.slice(0, index + 1) });
      expect(screen()).toContain(`${index + 1} of 24`);
      expect(screen()).not.toMatch(NAME);
      const large = shown("TileMosaic").at(-1)!;
      expect(large.liftTileIndex).toBe(lesson.tile);
      expect(large.tiles).toHaveLength(index + 1);
      tiles.push(lesson.tile);

      if (index < LESSONS.length - 1) await press("next");
    }
    expect(new Set(tiles).size).toBe(24);
    expect(basicsStore().get(PLAYER)?.outcome).toBe("finished");

    // The last one leads to the map, which opens the painting.
    expect(next()!.children).toEqual(["See the painting"]);
    expect(mockRouter.back).not.toHaveBeenCalled();
    await press("next");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    expect(takePendingReveal()).toEqual({ sectionId: "basics", chapterId: "king-4", tileIndex: 0 });
  });

  it("the last lesson of a piece says so, with confetti", async () => {
    await open("rook-1");
    const said: string[] = [];
    for (const index of LESSONS.keys()) {
      await solve(index);
      const learned = /You learned the \w+! \d\/\d/.exec(screen())?.[0];
      if (learned) said.push(learned);
      expect(shown("Confetti")).toHaveLength(learned && index < 23 ? 1 : 0);
      await press("next");
    }
    expect(said).toEqual([
      "You learned the Rook! 1/6",
      "You learned the Bishop! 2/6",
      "You learned the Queen! 3/6",
      "You learned the Knight! 4/6",
      "You learned the Pawn! 5/6",
      "You learned the King! 6/6",
    ]);
  });

  it("the first one gives the first piece, and no other says it", async () => {
    await open("rook-1");
    await solve(0);
    expect(screen()).toContain("Your first piece!");
    expect(screen()).toContain("Finish the lessons to reveal the entire painting.");
    await press("next");
    await solve(1);
    expect(screen()).not.toContain("Your first piece!");
  });

  it("while a tile opens, the board under it is not read aloud and Back still is", async () => {
    const hidden = () => root.container.queryAll(({ props }) => props.accessibilityElementsHidden === true && props.importantForAccessibility === "no-hide-descendants");
    const place = "Rook, lesson 1 of 4";
    await open("rook-1");
    expect(screen()).toContain(place);
    expect(hidden().some((view) => view.queryAll(({ props }) => props.accessibilityLabel === place).length > 0)).toBe(false);
    await solve(0);
    expect(hidden().some((view) => view.queryAll(({ props }) => props.accessibilityLabel === place).length > 0)).toBe(true);
    expect(hidden().some((view) => view.queryAll(({ props }) => props.testID === "back" || props.testID === "next").length > 0)).toBe(false);
    expect(root.container.queryAll(({ props }) => props.accessibilityViewIsModal === true)).toHaveLength(0);
    await press("back");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
  });

  it("the same with the board effects off", async () => {
    mockEffects = false;
    await open("rook-1");
    for (const index of LESSONS.keys()) {
      await solve(index);
      await press("next");
    }
    expect(basicsStore().get(PLAYER)?.outcome).toBe("finished");
  });
});

describe("what a lesson shows", () => {
  it("show: the squares and the arrow, until the move", async () => {
    await open("rook-1");
    expect(shown("LitSquares")).toEqual([expect.objectContaining({ squares: LESSONS[0]!.highlight })]);
    expect(shown("LessonArrowMark")).toEqual([expect.objectContaining({ uci: "d4d8", knight: false })]);
    await move("d4d8");
    expect(shown("LitSquares")).toEqual([]);
    expect(shown("LessonArrowMark")).toEqual([]);
  });

  it("the first lesson of a visit starts once the screen stands still, the next ones at once", async () => {
    await push("rook-1");
    await wait(900);
    expect(shown("LitSquares")).toEqual([]);
    await arrive();
    expect(shown("LitSquares")).toHaveLength(1);
    await solve(0);
    await press("next");
    expect(shown("GlowingTarget")).toEqual([expect.objectContaining({ square: "g2" })]);
  });

  it("and it does not wait for ever, nor where nothing moves", async () => {
    await push("rook-1");
    await wait(1500);
    expect(shown("LitSquares")).toHaveLength(1);
    await act(async () => root.unmount());

    root = createRoot();
    mockEffects = false;
    await push("rook-1");
    expect(shown("LitSquares")).toHaveLength(1);
  });

  it("any legal move is right where the lesson only shows the piece", async () => {
    await open("rook-1");
    await move("d4h4");
    expect(mockBubble).toEqual(expect.objectContaining({ text: "Well done!", tone: "correct" }));
    expect(basicsStore().get(PLAYER)?.done).toEqual(["rook-1"]);
  });

  it("a game says what is left and lets the piece take another way", async () => {
    ids.slice(0, 3).forEach((id) => basicsStore().complete(PLAYER, id));
    await open("rook-4");
    expect(shown("Stars")).toEqual([expect.objectContaining({ left: ["a6", "f6", "f2"] })]);
    // Nowhere in particular: allowed, nothing is taken back.
    await move("a1a3");
    expect(mockBoard.resets).toEqual([]);
    await move("a3a6");
    expect(mockBubble.text).toBe("Two stars left!");
    await move("a6f6");
    expect(mockBubble.text).toBe("One star left!");
    await move("f6f2");
    expect(next()).not.toBeNull();
  });

  it("the king's game: out of check, black's one answer, then mate", async () => {
    ids.slice(0, 23).forEach((id) => basicsStore().complete(PLAYER, id));
    await open("king-4");
    expect(shown("AttackedSquare")).toEqual([expect.objectContaining({ square: "h1" })]);
    await move("h1g1");
    expect(mockBoard.replies).toEqual(["b7b6"]);
    expect(mockBubble.text).toBe("You're safe! Now find the checkmate.");
    await move("a1a8");
    expect(mockSounds).toEqual(["move", "reply", "solved"]);
  });
});

describe("a wrong move", () => {
  it("slides back, says why, and the second one brings the arrow; any number of tries", async () => {
    basicsStore().complete(PLAYER, "rook-1");
    await open("rook-2");
    expect(shown("LessonArrowMark")).toEqual([]);

    await move("b2c3");
    expect(mockBubble).toEqual(expect.objectContaining({ text: "Rooks can't move diagonally. Try a straight line.", tone: "wrong" }));
    expect(mockBoard.resets).toEqual([{ fen: lessonFen(startLesson(LESSONS[1]!)), slideBack: { from: "b2", to: "c3" } }]);
    expect(shown("LessonArrowMark")).toEqual([]);

    // A good rook move, only not the one asked for.
    await move("b2b7");
    expect(mockBubble.text).toBe("Good rook move! Now try the glowing square.");
    expect(shown("LessonArrowMark")).toEqual([expect.objectContaining({ uci: "b2g2" })]);

    for (let i = 0; i < 20; i++) await move("b2c4");
    expect(mockBubble.text).toBe("Rooks only move in straight lines.");
    expect(next()).toBeNull();

    await solve(1);
    expect(next()).not.toBeNull();
    expect(eventsOf("basics_lesson_completed")).toEqual([{ lesson: "rook-2", wrong: 22, duration_ms: expect.any(Number) }]);
  });

  it("costs nothing: nothing is sent, the rating and the journey stay as they were", async () => {
    const journey = { player: { total_coins: 120, clean_streak: 4, day_streak: 2 }, sections: [] };
    client.setQueryData(["journey", "en"], journey);
    const before = client.getQueryCache().getAll().map(({ queryKey, state }) => [queryKey, state.data]);
    await open("rook-1");
    for (const index of LESSONS.keys()) {
      const wrong = impossible(index);
      const count = mockBoard.resets.length;
      await move(wrong);
      await move(wrong);
      expect({ lesson: ids[index], takenBack: mockBoard.resets.length - count }).toEqual({ lesson: ids[index], takenBack: 2 });
      await solve(index);
      await press("next");
    }
    expect(eventsOf("basics_lesson_completed").map((event) => event.wrong)).toEqual(ids.map(() => 2));
    expect(mockRpc).not.toHaveBeenCalled();
    expect(client.getQueryCache().getAll().map(({ queryKey, state }) => [queryKey, state.data]).filter(([key]) => (key as string[])[0] !== "basics")).toEqual(before);
    // The server is only ever asked whether the lessons are over.
    expect([...new Set(mockTables.mock.calls.flat())].sort()).toEqual(["player_basics", "player_ratings"]);
  });
});

describe("the progress and the events", () => {
  it("each event once: started, every lesson, finished", async () => {
    await open("rook-1");
    for (const index of LESSONS.keys()) {
      await solve(index);
      await press("next");
    }
    expect(eventsOf("basics_started")).toEqual([{}]);
    expect(eventsOf("basics_lesson_completed").map(({ lesson }) => lesson)).toEqual(ids);
    expect(eventsOf("basics_lesson_completed").every(({ wrong, duration_ms }) => wrong === 0 && Number(duration_ms) > 0)).toBe(true);
    expect(eventsOf("basics_completed")).toEqual([{}]);
    expect(mockTrack.mock.calls.at(-1)![0]).toBe("basics_completed");
  });

  it("left and opened again: the next lesson, not the first, and started is not told twice", async () => {
    await open("rook-1");
    await solve(0);
    await press("back");
    expect(mockRouter.back).toHaveBeenCalledTimes(1);
    await act(async () => root.unmount());
    root = createRoot();
    await open("rook-2");
    expect(mockBubble.text).toBe(LESSONS[1]!.bubble);
    expect(eventsOf("basics_started")).toHaveLength(1);
  });

  it("played again: no tile, no event, and the map has nothing to open", async () => {
    basicsStore().complete(PLAYER, "rook-1");
    await open("rook-1");
    await solve(0);
    expect(screen()).not.toContain("Your first piece!");
    expect(shown("TileMosaic").at(-1)!.liftTileIndex).toBeNull();
    expect(takePendingReveal()).toBeNull();
    expect(eventsOf("basics_lesson_completed")).toEqual([]);
    await press("next");
    expect(mockBubble.text).toBe(LESSONS[1]!.bubble);
  });
});

describe("who may open a lesson", () => {
  it("only the next one and those done", async () => {
    await open("rook-3");
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("nobody of another level", async () => {
    client.setQueryData(["profile", PLAYER], { id: PLAYER, display_name: "Brave Monet", start_level: "easy" });
    await open("rook-1");
    expect(mockRedirect).toHaveBeenCalledWith("/");
    expect(eventsOf("basics_started")).toEqual([]);
  });

  it("nobody who skipped them", async () => {
    basicsStore().skip(PLAYER);
    await open("rook-1");
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });

  it("not an address that does not exist", async () => {
    await open("rook-9");
    expect(mockRedirect).toHaveBeenCalledWith("/");
  });
});
