import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import * as ReactQuery from "@tanstack/react-query";
import * as React from "react";
import { act, type ComponentType } from "react";
import * as ReactNative from "react-native";
import { createRoot, type Root } from "test-renderer";

import type { Journey, StartLevel } from "@/api/types";
import { journey as solvedJourney } from "@/features/offline/__tests__/fixtures";
import { createMemoryStore } from "@/lib/kv-store";

// After the level is saved the first puzzle opens by itself instead of the map, once (specs/037-first-open);
// for a player new to chess the first lesson does, and the map has the lessons (specs/038-learn-the-basics).
// The real map screen and the real complete_onboarding, over a fake server, router and map.

const mockRpc = jest.fn<(name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>();
/** The player's rows on the server, by table, and whether it answers. */
let mockRows: Record<string, unknown>;
let mockAnswer: () => Promise<void>;
jest.mock("@/lib/supabase", () => ({
  supabase: {
    rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args),
    from: (table: string) => {
      const query = {
        select: () => query,
        eq: () => query,
        maybeSingle: async () => {
          await mockAnswer();
          return { data: mockRows[table] ?? null, error: null };
        },
      };
      return query;
    },
  },
}));
jest.mock("@/features/auth/auth-provider", () => ({ useAuth: () => ({ status: "signed-in", session: { user: { id: "player-1" } } }) }));

/** What the phone keeps when the app is closed. */
let mockPhone = createMemoryStore();
jest.mock("@/lib/kv-store", () => ({ ...jest.requireActual<object>("@/lib/kv-store"), deviceStore: () => mockPhone }));

const mockPush = jest.fn();
let mockFocused = true;
jest.mock("expo-router", () => ({ router: { push: (href: unknown) => mockPush(href) }, useIsFocused: () => mockFocused }));

/** What the map screen gets: the journey, or an error. */
let mockJourney: { data?: Journey; isPending: boolean; isError: boolean };
jest.mock("@/features/offline/use-play-journey", () => ({
  usePlayJourney: () => ({ query: { ...mockJourney, dataUpdatedAt: 0, refetch: () => undefined }, data: mockJourney.data, pendingSync: false }),
}));
jest.mock("@/lib/network", () => ({ useOnline: () => true, recheckOnline: () => undefined }));

/** The map is on the screen, with this journey; the opening sound would play. */
let mockMapShown = false;
let mockMapJourney: Journey | null = null;
jest.mock("@/features/map/journey-map", () => ({
  JourneyMap: ({ journey }: { journey: Journey }) => {
    mockMapShown = true;
    mockMapJourney = journey;
    return null;
  },
}));
const mockOpenSound = jest.fn();
jest.mock("@/features/sound/journey-open-sound", () => ({ useJourneyOpenSound: (shown: boolean) => mockOpenSound(shown) }));

/** What the error notice says and its button. */
let mockNotice: { title: string; message?: string; retryLabel?: string } | null = null;
jest.mock("@/components/retry-notice", () => ({
  RetryNotice: (props: { title: string; message?: string; retryLabel?: string }) => {
    mockNotice = props;
    return null;
  },
}));

const LEVELS: readonly StartLevel[] = ["beginner", "easy", "medium", "hard", "expert"];
const profileOf = (level: StartLevel) => ({ id: "player-1", display_name: "Brave Monet", start_level: level });

/** A player who has solved nothing. */
function newJourney(): Journey {
  const journey = solvedJourney();
  const [first, ...rest] = journey.sections;
  return {
    ...journey,
    sections: [
      { ...first!, tiles_open: 0, tiles: [], next_chapter_id: "A1", chapters: first!.chapters.map((chapter) => ({ ...chapter, completed: false })) },
      ...rest,
    ],
  };
}

let root: Root;
let client: ReactQuery.QueryClient;
let MapScreen: ComponentType;
let firstOpen: typeof import("@/features/onboarding/first-open");
let onboarding: typeof import("@/api/onboarding");
let basics: typeof import("@/features/basics/store");

/** One copy of these for the app and the renderer, or the hooks and contexts would not meet. */
const SHARED: Record<string, unknown> = { react: React, "react-native": ReactNative, "@tanstack/react-query": ReactQuery };

/** A cold start: the app's modules are new, and with them what was only in memory. The phone keeps its files. */
function launch() {
  jest.isolateModules(() => {
    for (const [name, shared] of Object.entries(SHARED)) jest.doMock(name, () => shared);
    require("@/i18n");
    firstOpen = require("@/features/onboarding/first-open");
    onboarding = require("@/api/onboarding");
    basics = require("@/features/basics/store");
    MapScreen = (require("../../../../app/(tabs)/index") as { default: ComponentType }).default;
  });
}

async function render(Screen: ComponentType) {
  mockMapShown = false;
  mockMapJourney = null;
  await act(async () => {
    root.render(
      <ReactQuery.QueryClientProvider client={client}>
        <Screen />
      </ReactQuery.QueryClientProvider>,
    );
  });
}

async function settle(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

/** Saves the level as the level screen does. The server answers with the profile and has its rating. */
async function saveLevel(startLevel: StartLevel = "beginner", newToChess = false) {
  const rating = newToChess ? 600 : 800;
  mockRpc.mockResolvedValueOnce({ data: { profile: profileOf(startLevel), rating: { rating, rd: 350 } }, error: null });
  mockRows = { profiles: profileOf(startLevel), player_ratings: { rating } };
  let mutate: ReturnType<typeof onboarding.useCompleteOnboarding>["mutate"];
  function Level() {
    ({ mutate } = onboarding.useCompleteOnboarding());
    return null;
  }
  await render(Level);
  await act(async () => mutate({ startLevel, newToChess }));
  await settle(10);
}

const mapSections = () => mockMapJourney?.sections.map(({ section_id }) => section_id);

beforeEach(() => {
  jest.useFakeTimers();
  mockRpc.mockReset();
  mockRows = { profiles: profileOf("beginner"), player_ratings: { rating: 800 } };
  mockAnswer = async () => undefined;
  mockPhone = createMemoryStore();
  mockPush.mockReset();
  mockOpenSound.mockReset();
  mockFocused = true;
  mockNotice = null;
  mockJourney = { isPending: true, isError: false };
  client = new ReactQuery.QueryClient({ defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } } });
  root = createRoot();
  launch();
});

afterEach(async () => {
  await act(async () => root.unmount());
  client.clear();
  jest.useRealTimers();
});

describe("the first puzzle opens by itself", () => {
  it("once the level is saved and the journey is there, before the map is seen", async () => {
    await saveLevel();
    await render(MapScreen);
    expect(mockPush).not.toHaveBeenCalled();

    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockPush.mock.calls).toEqual([[{ pathname: "/puzzle/[chapterId]", params: { chapterId: "A1", sectionId: "A" } }]]);
    expect(mockMapShown).toBe(false);

    // The puzzle covers the screen: the map is drawn under it, silent until it is seen.
    mockFocused = false;
    await settle(firstOpen.COVERED_MS);
    expect(mockMapShown).toBe(true);
    expect(mockOpenSound).not.toHaveBeenCalledWith(true);
  });

  it("only once: back from it, left or solved, the map is there", async () => {
    await saveLevel();
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);

    // Given up: nothing is solved, and still it does not open again.
    await render(MapScreen);
    expect(mockMapShown).toBe(true);
    expect(mockOpenSound).toHaveBeenLastCalledWith(true);
    // Another tab and back, with a journey fetched again.
    await act(async () => root.render(<></>));
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("not at the next launch, even if it never opened", async () => {
    await saveLevel();
    // The app is closed before the journey came.
    launch();
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockMapShown).toBe(true);
  });

  it("after a journey that did not load at first", async () => {
    await saveLevel();
    mockJourney = { isPending: false, isError: true };
    await render(MapScreen);
    expect(mockNotice).toEqual(
      expect.objectContaining({
        title: "Couldn't load your journey",
        message: "Check your connection and try again.",
        retryLabel: "Try Again",
      }),
    );
    expect(mockPush).not.toHaveBeenCalled();

    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockPush).toHaveBeenCalledTimes(1);
  });

  it("not when the level could not be saved", async () => {
    mockRpc.mockResolvedValueOnce({ data: null, error: { message: "network", code: "", details: "", hint: "" } });
    await saveLevel();
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockMapShown).toBe(true);
  });
});

describe("an account that was there before", () => {
  it("signing in to it opens the map: no level is saved", async () => {
    mockJourney = { data: solvedJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockMapShown).toBe(true);
    expect(mockOpenSound).toHaveBeenLastCalledWith(true);
  });

  it("with progress the map opens even if the mark were set", async () => {
    firstOpen.startFirstOpen();
    mockJourney = { data: solvedJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockMapShown).toBe(true);
  });
});

describe("new to chess", () => {
  const LESSON_1 = [{ pathname: "/lesson/[lessonId]", params: { lessonId: "rook-1" } }];

  it("opens the first lesson at once: it waits for no journey", async () => {
    await saveLevel("beginner", true);
    expect(mockRpc.mock.calls).toEqual([["complete_onboarding", { p_start_level: "beginner", p_display_name: undefined, p_new_to_chess: true }]]);

    await render(MapScreen);
    expect(mockPush.mock.calls).toEqual([LESSON_1]);
    expect(mockMapShown).toBe(false);
  });

  it("only once: back from it the map is there, the lessons first and the rest locked", async () => {
    await saveLevel("beginner", true);
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    await render(MapScreen);

    expect(mockPush.mock.calls).toEqual([LESSON_1]);
    expect(mapSections()).toEqual(["basics", ...newJourney().sections.map(({ section_id }) => section_id)]);
    const [lessons, ...others] = mockMapJourney!.sections;
    expect(lessons).toEqual(expect.objectContaining({ status: "active", next_chapter_id: "rook-1", tiles_open: 0 }));
    expect(others.every(({ status, next_chapter_id }) => status === "locked" && next_chapter_id === null)).toBe(true);
  });

  it("at the next launch the map opens where the lessons stopped", async () => {
    await saveLevel("beginner", true);
    basics.basicsStore().complete("player-1", "rook-1");
    basics.basicsStore().complete("player-1", "rook-2");
    launch();
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockMapJourney!.sections[0]).toEqual(expect.objectContaining({ section_id: "basics", next_chapter_id: "rook-3", tiles_open: 2 }));
  });

  it("skipped: the lessons are gone and the first section is as the server says", async () => {
    await saveLevel("beginner", true);
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(firstOpen.COVERED_MS);
    await act(async () => basics.basicsStore().skip("player-1"));
    expect(mockMapJourney).toEqual(newJourney());
  });
});

describe("the other five levels", () => {
  it.each(LEVELS)("%s: the first puzzle opens, nothing of the lessons is sent or shown", async (level) => {
    await saveLevel(level);
    expect(mockRpc.mock.calls).toEqual([["complete_onboarding", { p_start_level: level, p_display_name: undefined }]]);
    expect(Object.keys(mockRpc.mock.calls[0]![1])).not.toContain("p_new_to_chess");

    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockPush.mock.calls).toEqual([[{ pathname: "/puzzle/[chapterId]", params: { chapterId: "A1", sectionId: "A" } }]]);
    await settle(firstOpen.COVERED_MS);
    expect(mockMapJourney).toEqual(newJourney());
    expect(mockPhone.keys()).toEqual([]);
  });
});

describe("the same account on a new phone", () => {
  /** Signed in there: the phone has nothing of this player, and the map comes with the profile. */
  async function open(rows: Record<string, unknown>) {
    mockRows = { profiles: profileOf("beginner"), player_ratings: { rating: 600 }, ...rows };
    client.setQueryData(["profile", "player-1"], profileOf("beginner"));
    mockJourney = { data: newJourney(), isPending: false, isError: false };
    await render(MapScreen);
    await settle(10);
  }

  it("lessons finished: they are on the map, done, and the journey goes on", async () => {
    await open({ player_basics: { status: "finished" } });
    expect(mockMapJourney!.sections[0]).toEqual(expect.objectContaining({ section_id: "basics", status: "completed", tiles_open: 24 }));
    expect(mockMapJourney!.sections.slice(1)).toEqual(newJourney().sections);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("lessons skipped: no lessons", async () => {
    await open({ player_basics: { status: "skipped" } });
    expect(mockMapJourney).toEqual(newJourney());
  });

  it("lessons not over: they start over", async () => {
    await open({});
    expect(mockMapJourney!.sections[0]).toEqual(expect.objectContaining({ section_id: "basics", next_chapter_id: "rook-1", tiles_open: 0 }));
  });

  it("a beginner who never had them: no lessons", async () => {
    await open({ player_ratings: { rating: 800 } });
    expect(mockMapJourney).toEqual(newJourney());
  });

  it("waits for the server's answer before the map of a beginner who has solved nothing, and only then", async () => {
    let answer = () => undefined as void;
    mockAnswer = () => new Promise<void>((resolve) => (answer = resolve));
    await open({});
    expect(mockMapShown).toBe(false);
    // Somebody who has solved a step is not held up.
    mockJourney = { data: solvedJourney(), isPending: false, isError: false };
    await render(MapScreen);
    expect(mockMapJourney).toEqual(solvedJourney());
    answer();
  });
});

describe("firstStep", () => {
  it("is the step the map points to, and nothing once a step is solved", () => {
    expect(firstOpen.firstStep(newJourney())).toEqual({ chapterId: "A1", sectionId: "A" });
    expect(firstOpen.firstStep(solvedJourney())).toBeNull();
    expect(firstOpen.firstStep({ ...newJourney(), sections: [], focus_section_id: null })).toBeNull();
  });
});
