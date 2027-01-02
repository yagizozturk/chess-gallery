import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "test-renderer";

import type { JourneySection, SaveAttemptResult } from "@/api/types";
import { PuzzleResult } from "@/features/puzzle/puzzle-result";
import { RESULT_TIMING as T } from "@/features/puzzle/result-timing";
import { RULES } from "@/features/titles/__tests__/rules-fixture";
import "@/i18n";

// The result screen (specs/041-result-polish): the painting's progress under the piece that opens, and when the
// road of the titles shows by itself. What is only drawn is a stand-in, and every animation ends at once.

jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const { useRef } = jest.requireActual<typeof React>("react");
  const same = (value: unknown) => value;
  return {
    __esModule: true,
    default: { View },
    cancelAnimation: () => undefined,
    Easing: new Proxy({}, { get: () => () => undefined }),
    FadeIn: { duration: () => undefined },
    interpolateColor: () => "#000",
    useAnimatedReaction: () => undefined,
    useAnimatedStyle: () => ({}),
    useReducedMotion: () => false,
    useSharedValue: (value: unknown) => useRef({ value }).current,
    withDelay: (_: number, value: unknown) => value,
    withSequence: (...values: unknown[]) => values.at(-1),
    withTiming: same,
  };
});
jest.mock("react-native-worklets", () => ({ scheduleOnRN: () => undefined }));
jest.mock("react-native-safe-area-context", () => ({ useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }) }));
jest.mock("expo-audio", () => ({ useAudioPlayer: () => ({ seekTo: async () => undefined, play: () => undefined }) }));
jest.mock("expo-haptics", () => ({ impactAsync: async () => undefined, ImpactFeedbackStyle: {} }));
jest.mock("expo-image", () => ({ Image: () => null }));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("@/features/settings/sound-setting", () => ({ useSoundEnabled: () => false }));
jest.mock("@/features/sound/button-sound", () => ({ withButtonSound: (onPress: unknown) => onPress }));
jest.mock("@/features/titles/paint-tube", () => ({ EDGE: 6, PaintTube: () => null }));
jest.mock("@/features/puzzle/masterpiece-seal", () => ({ SEAL_WIDTH: 60, MasterpieceSeal: () => null }));
jest.mock("@/features/puzzle/puzzle-ui", () => ({ PuzzleButton: () => null }));
let mockRoads = 0;
jest.mock("@/features/titles/title-road", () => ({
  ROAD_ROWS: 9,
  TitleRoad: () => {
    mockRoads += 1;
    return null;
  },
}));
type Mosaic = { glow: { tileIndex: number } | null; liftTileIndex: number | null; revealed: boolean };
let mockMosaic: Mosaic | null;
jest.mock("@/features/map/tile-mosaic", () => ({
  TileMosaic: (props: Mosaic) => {
    mockMosaic = props;
    return null;
  },
}));

const NAME = "The Starry Night";
function section(open: number, total: number, values: Partial<JourneySection> = {}): JourneySection {
  return {
    section_id: "a",
    grid_rows: total / 3,
    grid_cols: 3,
    total_tiles: total,
    status: "active",
    tiles_open: open,
    guessed_correctly: false,
    revealed: false,
    tiles: Array.from({ length: open }, (_, i) => ({ tile_index: i, url: `tile-${i}` })),
    painting: { width: 60, height: 80, title: NAME, full_image_url: "full" },
    ...values,
  } as unknown as JourneySection;
}
const result = (before: number, after: number, tile: number | null = 3) =>
  ({
    revealed_tile_index: tile,
    duration_ms: 9000,
    coins: { total: after - before, puzzle: after - before, lost: 0, outcome: "gain", final_bonus: 0, full_collection: 0, achievements: 0, breakdown: null },
    balance: { before, after },
  }) as unknown as SaveAttemptResult;

let root: Root;
type Node = { props: Record<string, unknown>; children: (Node | string)[] };
function nodes(node: unknown = root.container): Node[] {
  if (typeof node === "string") return [];
  const found = node as Node;
  return [found, ...found.children.flatMap(nodes)];
}
const texts = () => nodes().flatMap((node) => node.children.filter((child) => typeof child === "string")).join("|");
const wait = async (ms: number) => {
  // In steps: one timer's screen starts the next one's.
  for (let left = ms; left > 0; left -= 500) await act(async () => void jest.advanceTimersByTime(Math.min(500, left)));
};

async function show(shown: JourneySection, solved: SaveAttemptResult, firstPiece = false) {
  await act(async () =>
    root.render(
      <PuzzleResult
        visible
        result={solved}
        accuracy={100}
        hints={0}
        mistakes={0}
        section={shown}
        rules={RULES}
        coins={0}
        firstPiece={firstPiece}
        onUrlExpired={() => undefined}
        onContinue={() => undefined}
        onPlayAgain={() => undefined}
      />,
    ),
  );
  const stage = nodes().find(({ props }) => typeof props.onLayout === "function");
  if (stage) await act(async () => (stage.props.onLayout as (event: unknown) => void)({ nativeEvent: { layout: { height: 420 } } }));
}
/** The tube's button: what it offers now. */
const tube = () => nodes().find(({ props }) => /titles/.test(String(props.accessibilityLabel)) && typeof props.onClick === "function");
const tapTube = () => act(async () => (tube()!.props.onClick as (event: unknown) => void)({ currentTarget: null, target: null, stopPropagation: () => undefined }));

beforeEach(() => {
  jest.useFakeTimers();
  mockRoads = 0;
  mockMosaic = null;
  root = createRoot();
});
afterEach(async () => {
  await act(async () => root.unmount());
  jest.useRealTimers();
});

describe("the piece that opens", () => {
  it.each([9, 12, 24])("fills the painting's progress as its cloth lifts, of %i", async (total) => {
    await show(section(4, total), result(460, 470));
    expect(texts()).toContain(`3/${total}`);
    expect(mockMosaic).toMatchObject({ liftTileIndex: 3, glow: { tileIndex: 3 } });
    await wait(T.progressAtMs);
    expect(texts()).toContain(`4/${total}`);
    expect(texts()).not.toContain(NAME);

    // Two seconds in all, then it leaves with its progress.
    await wait(T.paintingMs - T.progressAtMs - 50);
    expect(texts()).toContain(`4/${total}`);
    await wait(T.leaveMs + 100);
    expect(texts()).not.toContain(`/${total}`);
  });

  it("counts the steps of a painting named before, and points the piece out without a cloth", async () => {
    await show(section(5, 9, { guessed_correctly: true, revealed: true }), result(460, 470, 4));
    expect(texts()).toContain("4/9");
    expect(mockMosaic).toMatchObject({ revealed: true, liftTileIndex: null, glow: { tileIndex: 4 } });
    await wait(T.progressAtMs);
    expect(texts()).toContain("5/9");
    expect(texts()).not.toContain(NAME);
  });

  it("waits for a picture that is late, and is right without it", async () => {
    await show(section(3, 9), result(460, 470));
    await wait(T.progressAtMs + 100);
    expect(texts()).toContain("3/9");
    await show(section(4, 9), result(460, 470));
    await wait(T.progressAtMs);
    expect(texts()).toContain("4/9");
  });

  it("the player's first piece stands alone, as before", async () => {
    await show(section(1, 9), result(0, 10, 0), true);
    await wait(3000);
    expect(texts()).toContain("Your first piece!");
    expect(texts()).not.toMatch(/\d\/9/);
    expect(mockMosaic?.glow).toBeNull();
  });
});

describe("the road of the titles", () => {
  const END = 20_000;

  it("shows by itself when a level within the title is passed", async () => {
    await show(section(4, 9), result(640, 660));
    await wait(END);
    expect(mockRoads).toBeGreaterThan(0);
    expect(tube()?.props.accessibilityLabel).toBe("Close the titles");
  });

  it.each([
    ["the title is new", 445, 455],
    ["no level is passed", 460, 470],
  ])("does not when %s; a tap opens and closes it", async (_, before, after) => {
    await show(section(4, 9), result(before, after));
    await wait(END);
    expect(mockRoads).toBe(0);
    for (let i = 0; i < 3; i++) {
      expect(tube()?.props.accessibilityLabel).toBe("Show all the titles");
      await tapTube();
      expect(tube()?.props.accessibilityLabel).toBe("Close the titles");
      await tapTube();
    }
    expect(mockRoads).toBeGreaterThan(0);
  });
});
