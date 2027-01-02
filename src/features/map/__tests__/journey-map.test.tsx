import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type * as React from "react";
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "test-renderer";

import type { Journey, JourneySection, SectionWheel } from "@/api/types";
import { basicsSection, FINISHED_BASICS, withBasics } from "@/features/basics/basics-section";
import { LESSONS } from "@/features/basics/lessons";
import { JourneyMap } from "@/features/map/journey-map";
import type { StepState } from "@/features/map/map-rows";
import { journey as smallJourney } from "@/features/offline/__tests__/fixtures";
import { setPendingReveal, takePendingReveal } from "@/features/puzzle/pending-reveal";
import { setStreakNews } from "@/features/puzzle/streak-news";
import { en } from "@/i18n/en";
import "@/i18n";

// What a tap on the map opens (specs/040-puzzle-screen-polish): a step to play its puzzle or its lesson at once,
// one screen for two quick taps, nothing while the map moves. What is only drawn is a stand-in.

const mockRouter = { push: jest.fn<(href: unknown) => void>() };
let mockFocused = true;
jest.mock("expo-router", () => ({
  get router() {
    return mockRouter;
  },
  useIsFocused: () => mockFocused,
}));
jest.mock("expo-status-bar", () => ({ StatusBar: () => null }));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock("react-native-worklets", () => ({ scheduleOnRN: (run: (value: unknown) => void, value: unknown) => run(value) }));

type MockList = { data: { key: string }[]; renderItem: (info: { item: { key: string } }) => ReactNode; onScroll: (event: unknown) => void };
/** The list's scroll event, as the phone sends it. */
let mockScroll: (y: number) => void;
/** Where a glide was asked to end. */
const mockScrolledTo = jest.fn<(offset: number) => void>();
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const { useRef } = jest.requireActual<typeof React>("react");
  const entering = { duration: () => undefined };
  return {
    __esModule: true,
    default: {
      View,
      FlatList: ({ data, renderItem, onScroll }: MockList) => {
        mockScroll = (y) => onScroll({ contentOffset: { y } });
        return data.map((item) => <View key={item.key}>{renderItem({ item })}</View>);
      },
    },
    cancelAnimation: () => undefined,
    Easing: { inOut: () => undefined, cubic: undefined },
    FadeInDown: entering,
    FadeOutDown: entering,
    scrollTo: () => undefined,
    useAnimatedReaction: () => undefined,
    useAnimatedRef: () => useRef({ scrollToOffset: ({ offset }: { offset: number }) => mockScrolledTo(offset) }),
    useAnimatedScrollHandler: ({ onScroll }: { onScroll: unknown }) => onScroll,
    useAnimatedStyle: () => ({}),
    // At once, without a glide.
    useReducedMotion: () => true,
    useSharedValue: (value: unknown) => useRef({ value }).current,
    withTiming: (value: unknown) => value,
  };
});

type Step = { number: number; state: StepState; label?: string; onPress: () => void };
let mockSteps: Step[] = [];
jest.mock("@/features/map/step-node", () => ({
  StepNode: (props: Step) => {
    mockSteps.push(props);
    return null;
  },
}));
let mockWheels: { wheel: SectionWheel; onPress: () => void }[] = [];
jest.mock("@/features/bonus/wheel-node", () => ({
  WheelNode: (props: (typeof mockWheels)[number]) => {
    mockWheels.push(props);
    return null;
  },
}));
let mockViewer: { visible: boolean; onClose: () => void };
jest.mock("@/features/map/painting-viewer", () => ({
  PaintingViewer: (props: typeof mockViewer) => {
    mockViewer = props;
    return null;
  },
}));
const mockToast = jest.fn<(toast: { title: string; message?: string }) => void>();
/** Another toast is on the screen. */
let mockToastShown = false;
jest.mock("@/components/toast", () => {
  const toast = { show: (shown: { title: string }) => mockToast(shown) };
  return { useToast: () => toast, useToastShown: () => mockToastShown };
});
jest.mock("@/features/auth/auth-provider", () => ({ useAuth: () => ({ status: "signed-out" }) }));
jest.mock("@/lib/analytics", () => ({ track: () => undefined }));
jest.mock("@/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("@/features/basics/use-skip-basics", () => ({ useSkipBasics: () => () => undefined }));
jest.mock("@/features/basics/piece-icon", () => ({ PIECE_ICONS: {} }));
jest.mock("@/features/review/review", () => ({ dropReviewRequest: () => undefined, requestReview: () => undefined, useReviewPrompt: () => undefined }));
jest.mock("@/features/map/rive-figures", () => ({ riveFigureDecorations: () => [] }));
jest.mock("@/features/map/decoration-url", () => ({ decorationUrl: (path: string) => path }));
jest.mock("@/features/map/use-card-collapse", () => {
  const collapse = { scroll: { value: {} }, progress: { value: 0 }, expand: () => undefined, release: () => undefined };
  return { useCardCollapse: () => collapse };
});
jest.mock("@/features/map/card-rules", () => ({
  ...jest.requireActual<object>("@/features/map/card-rules"),
  scrolled: (value: unknown) => value,
}));
jest.mock("@/components/chunky", () => ({ Chunky: () => null }));
jest.mock("@/components/tab-bar", () => ({ TAB_BAR_HEIGHT: 60 }));
let mockReminder: (busy: boolean) => void;
jest.mock("@/features/auth/save-account-reminder", () => ({
  SaveAccountReminder: ({ onBusy }: { onBusy: (busy: boolean) => void }) => {
    mockReminder = onBusy;
    return null;
  },
}));
jest.mock("@/features/bonus/boost-chip", () => ({ BoostChip: () => null }));
jest.mock("@/features/map/final-painting", () => ({ FinalPainting: () => null, finalPaintingSize: () => ({ width: 90, height: 90 }) }));
jest.mock("@/features/map/gate-art", () => ({ GateArt: () => null }));
jest.mock("@/features/map/guess-modal", () => ({ GuessModal: () => null }));
jest.mock("@/features/map/map-backdrop", () => ({ MapBackdrop: () => null }));
jest.mock("@/features/map/path-button", () => ({ pathButtonHeight: () => 70 }));
jest.mock("@/features/map/section-card", () => ({ SectionCard: () => null }));
jest.mock("@/features/map/section-divider", () => ({ SectionDivider: () => null }));
jest.mock("@/features/map/side-decoration", () => ({ SideDecoration: () => null }));
jest.mock("@/features/map/top-bar", () => ({ TOP_BAR_HEIGHT: 50, TopBar: () => null }));
jest.mock("@/features/offline/offline-banner", () => ({ OfflineBanner: () => null }));
jest.mock("@/features/offline/require-online", () => ({ requireOnline: () => true }));
jest.mock("@/features/titles/title-celebration", () => ({ TitleCelebration: () => null }));

let root: Root;
let shown: Journey;

async function show(next: Journey = shown) {
  shown = next;
  mockSteps = [];
  mockWheels = [];
  await act(async () => root.render(<JourneyMap journey={{ ...shown }} fetchedAt={0} onUrlExpired={() => undefined} />));
}
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));
const step = (state: StepState) => mockSteps.find((one) => one.state === state)!;
const tap = (...buttons: { onPress: () => void }[]) => act(async () => buttons.forEach((button) => button.onPress()));
const toasts = () => mockToast.mock.calls.map(([toast]) => toast);
const PUZZLE = { pathname: "/puzzle/[chapterId]", params: { chapterId: "A3", sectionId: "A" } };

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockFocused = true;
  mockToastShown = false;
  root = createRoot();
  await show(smallJourney());
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

describe("a tap on a step", () => {
  it("to play opens its puzzle at once", async () => {
    await tap(step("current"));
    expect(mockRouter.push.mock.calls).toEqual([[PUZZLE]]);
    expect(mockToast).not.toHaveBeenCalled();
  });

  it("twice opens one screen; back on the map the next tap opens again", async () => {
    await tap(step("current"), step("current"));
    await wait(300);
    await tap(step("current"));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);

    mockFocused = false;
    await show();
    await tap(step("current"));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);

    mockFocused = true;
    await show();
    await tap(step("current"));
    expect(mockRouter.push).toHaveBeenCalledTimes(2);
  });

  it("opens nothing while the map moves", async () => {
    await act(async () => mockScroll(40));
    await tap(step("current"));
    await wait(60);
    await tap(step("current"));
    expect(mockRouter.push).not.toHaveBeenCalled();
    await wait(200);
    await tap(step("current"));
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });

  it("solved or locked says so, as before", async () => {
    await tap(step("completed"));
    const next = mockSteps.filter(({ state }) => state === "locked");
    // B's first step: its whole section is locked.
    await tap(next.find(({ number }) => number === 1)!);
    expect(toasts()).toEqual([
      expect.objectContaining({ title: en.section.completedStep }),
      expect.objectContaining({ title: en.map.lockedTitle, message: en.map.lockedMessage }),
    ]);
    expect(mockRouter.push).not.toHaveBeenCalled();
  });
});

describe("a wheel", () => {
  const withWheel = (status: SectionWheel["status"]): Journey => {
    const journey = smallJourney();
    const [first, ...rest] = journey.sections as [JourneySection, ...JourneySection[]];
    return { ...journey, sections: [{ ...first, wheels: [{ wheel_id: "w1", after_step: 2, status }] }, ...rest] };
  };

  it("open goes to its game, once; locked says when it opens", async () => {
    await show(withWheel("open"));
    await tap(mockWheels[0]!, mockWheels[0]!);
    expect(mockRouter.push.mock.calls).toEqual([[{ pathname: "/bonus/[wheelId]", params: { wheelId: "w1" } }]]);
    await show(withWheel("locked"));
    await tap(mockWheels[0]!);
    expect(toasts()).toEqual([expect.objectContaining({ title: en.bonus.lockedTitle })]);
    expect(mockRouter.push).toHaveBeenCalledTimes(1);
  });
});

describe("the lessons", () => {
  const ids = LESSONS.map(({ id }) => id);

  it("open at once too, a done one again", async () => {
    await show(withBasics(smallJourney(), { kind: "active", done: ids.slice(0, 2) }));
    await tap(step("current"), step("current"));
    expect(mockRouter.push.mock.calls).toEqual([[{ pathname: "/lesson/[lessonId]", params: { lessonId: ids[2] } }]]);
    mockFocused = false;
    await show();
    mockFocused = true;
    await show();
    // The lessons stand at the bottom of the map, last in the list.
    await tap(mockSteps.filter(({ state }) => state === "completed").at(-1)!);
    expect(mockRouter.push.mock.calls[1]).toEqual([{ pathname: "/lesson/[lessonId]", params: { lessonId: ids[0] } }]);
  });

  it("over, the map goes to the first puzzle and says so in a toast; nothing opens by itself", async () => {
    const before = smallJourney();
    const sections = before.sections.map((one, i) =>
      i === 0 ? { ...one, tiles_open: 0, tiles: [], next_chapter_id: "A1", chapters: one.chapters.map((c) => ({ ...c, completed: false })) } : one,
    );
    expect(basicsSection(ids)).toEqual(FINISHED_BASICS);
    // The last lesson's tile, as the lesson leaves it for the map behind it.
    mockFocused = false;
    await show({ ...before, sections: [FINISHED_BASICS, ...sections] });
    await act(async () => setPendingReveal({ sectionId: FINISHED_BASICS.section_id, chapterId: ids[23]!, tileIndex: LESSONS[23]!.tile }));
    mockFocused = true;
    await show();
    expect(mockViewer.visible).toBe(true);
    mockScrolledTo.mockClear();
    await act(async () => mockViewer.onClose());

    expect(mockScrolledTo).toHaveBeenCalledTimes(1);
    expect(toasts()).toEqual([{ title: en.basics.finished.title, message: en.basics.finished.line, tone: "gold" }]);
    expect(mockRouter.push).not.toHaveBeenCalled();
    expect(takePendingReveal()).toBeNull();
  });
});

describe("a streak left out after the result (specs/041-result-polish)", () => {
  const leave = async () => {
    mockFocused = false;
    await show();
  };
  const comeBack = async (next?: Journey) => {
    mockFocused = true;
    await show(next);
  };
  const solved = (tiles: number): Journey => {
    const before = smallJourney();
    const sections = before.sections.map((one, i) =>
      i === 0 ? { ...one, tiles_open: tiles, tiles: Array.from({ length: tiles }, (_, tile_index) => ({ tile_index, url: null })), can_guess: false } : one,
    );
    return { ...before, sections };
  };

  it("is told once, when the map is back", async () => {
    await leave();
    await act(async () => setStreakNews({ kind: "day", count: 3 }));
    await wait(5000);
    expect(mockToast).not.toHaveBeenCalled();
    await comeBack();
    await wait(1000);
    expect(toasts()).toEqual([{ title: "3-day streak!", tone: "gold" }]);

    await leave();
    await comeBack();
    await wait(5000);
    expect(mockToast).toHaveBeenCalledTimes(1);
  });

  it("the puzzles in a row have their own words", async () => {
    await act(async () => setStreakNews({ kind: "puzzle", count: 10 }));
    await wait(1000);
    expect(toasts()).toEqual([{ title: "10 clean solves in a row!", tone: "gold" }]);
  });

  it("waits until the finished painting is closed", async () => {
    await leave();
    await act(async () => {
      setStreakNews({ kind: "day", count: 2 });
      setPendingReveal({ sectionId: "A", chapterId: "A4", tileIndex: 3 });
    });
    await comeBack(solved(4));
    expect(mockViewer.visible).toBe(true);
    await wait(10_000);
    expect(mockToast).not.toHaveBeenCalled();
    await act(async () => mockViewer.onClose());
    await wait(1000);
    expect(toasts()).toEqual([{ title: "2-day streak!", tone: "gold" }]);
  });

  it("waits for a toast that is already up, so that two never cover the card", async () => {
    mockToastShown = true;
    await act(async () => setStreakNews({ kind: "puzzle", count: 25 }));
    await show();
    await wait(3000);
    expect(mockToast).not.toHaveBeenCalled();
    mockToastShown = false;
    await show();
    await wait(1000);
    expect(toasts()).toEqual([{ title: "25 clean solves in a row!", tone: "gold" }]);
  });

  it("waits for the guest's save reminder, too", async () => {
    await act(async () => {
      setStreakNews({ kind: "day", count: 4 });
      mockReminder(true);
    });
    await wait(10_000);
    expect(mockToast).not.toHaveBeenCalled();
    await act(async () => mockReminder(false));
    await wait(1000);
    expect(toasts()).toEqual([{ title: "4-day streak!", tone: "gold" }]);
  });
});
