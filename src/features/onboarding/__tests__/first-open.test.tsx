import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import * as ReactQuery from "@tanstack/react-query";
import * as React from "react";
import { act, type ComponentType } from "react";
import * as ReactNative from "react-native";
import { createRoot, type Root } from "test-renderer";

import type { Journey } from "@/api/types";
import { journey as solvedJourney } from "@/features/offline/__tests__/fixtures";

// After the level is saved the first puzzle opens by itself instead of the map, once (specs/037-first-open):
// the real map screen and the real complete_onboarding, over a fake server, router and map.

const mockRpc = jest.fn<(name: string, args: Record<string, unknown>) => Promise<{ data: unknown; error: unknown }>>();
jest.mock("@/lib/supabase", () => ({
  supabase: { rpc: (name: string, args: Record<string, unknown>) => mockRpc(name, args) },
}));

const mockPush = jest.fn();
let mockFocused = true;
jest.mock("expo-router", () => ({ router: { push: (href: unknown) => mockPush(href) }, useIsFocused: () => mockFocused }));

/** What the map screen gets: the journey, or an error. */
let mockJourney: { data?: Journey; isPending: boolean; isError: boolean };
jest.mock("@/features/offline/use-play-journey", () => ({
  usePlayJourney: () => ({ query: { ...mockJourney, dataUpdatedAt: 0, refetch: () => undefined }, data: mockJourney.data, pendingSync: false }),
}));
jest.mock("@/lib/network", () => ({ useOnline: () => true, recheckOnline: () => undefined }));

/** The map is on the screen; the opening sound would play. */
let mockMapShown = false;
jest.mock("@/features/map/journey-map", () => ({
  JourneyMap: () => {
    mockMapShown = true;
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

const PROFILE = { profile: { id: "player-1", display_name: "Brave Monet", start_level: "beginner" }, rating: { rating: 800, rd: 350 } };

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

/** One copy of these for the app and the renderer, or the hooks and contexts would not meet. */
const SHARED: Record<string, unknown> = { react: React, "react-native": ReactNative, "@tanstack/react-query": ReactQuery };

/** A cold start: the app's modules are new, and with them what was only in memory. */
function launch() {
  jest.isolateModules(() => {
    for (const [name, shared] of Object.entries(SHARED)) jest.doMock(name, () => shared);
    require("@/i18n");
    firstOpen = require("@/features/onboarding/first-open");
    onboarding = require("@/api/onboarding");
    MapScreen = (require("../../../../app/(tabs)/index") as { default: ComponentType }).default;
  });
}

async function render(Screen: ComponentType) {
  mockMapShown = false;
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

/** Saves the level as the level screen does. */
async function saveLevel() {
  let mutate: ReturnType<typeof onboarding.useCompleteOnboarding>["mutate"];
  function Level() {
    ({ mutate } = onboarding.useCompleteOnboarding());
    return null;
  }
  await render(Level);
  await act(async () => mutate({ startLevel: "beginner" }));
  await settle(10);
}

beforeEach(() => {
  jest.useFakeTimers();
  mockRpc.mockReset();
  mockRpc.mockResolvedValue({ data: PROFILE, error: null });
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
    mockRpc.mockResolvedValue({ data: null, error: { message: "network", code: "", details: "", hint: "" } });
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

describe("firstStep", () => {
  it("is the step the map points to, and nothing once a step is solved", () => {
    expect(firstOpen.firstStep(newJourney())).toEqual({ chapterId: "A1", sectionId: "A" });
    expect(firstOpen.firstStep(solvedJourney())).toBeNull();
    expect(firstOpen.firstStep({ ...newJourney(), sections: [], focus_section_id: null })).toBeNull();
  });
});
