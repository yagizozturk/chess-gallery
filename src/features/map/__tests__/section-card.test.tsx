import { afterEach, beforeEach, describe, expect, it, jest } from "@jest/globals";
import type * as React from "react";
import { act } from "react";
import { createRoot, type Root } from "test-renderer";

import type { JourneySection } from "@/api/types";
import { BASICS_SECTION_ID } from "@/features/basics/basics-section";
import { type CardScroll, WIDE } from "@/features/map/card-rules";
import { SectionCard } from "@/features/map/section-card";
import { sectionTheme } from "@/features/map/section-theme";
import { newTiles, tileSeen } from "@/features/map/tile-seen";
import type { CardCollapse } from "@/features/map/use-card-collapse";
import { REVEAL_HOLD_MS } from "@/features/map/use-card-reveal";
import "@/i18n";

// The section card (specs/039-collapsing-section-card): what it says and lets the player do, wide and small,
// and the new tiles it opens once. The mosaic is a stand-in that writes down what it is asked to draw.

// Nothing moves here: a shared value is a box, a reaction runs when the card is drawn.
jest.mock("react-native-reanimated", () => {
  const { View } = jest.requireActual<typeof import("react-native")>("react-native");
  const { useEffect, useRef } = jest.requireActual<typeof React>("react");
  return {
    __esModule: true,
    default: { View },
    Easing: new Proxy({}, { get: () => () => undefined }),
    Extrapolation: {},
    FadeIn: { duration: () => undefined },
    interpolate: () => 1,
    useAnimatedStyle: () => ({}),
    useSharedValue: (value: unknown) => useRef({ value }).current,
    useAnimatedReaction: (read: () => unknown, react: (now: unknown, before: unknown) => void) => {
      const before = useRef<unknown>(null);
      useEffect(() => {
        const now = read();
        if (now !== before.current) react(now, before.current);
        before.current = now;
      });
    },
    withDelay: (_: number, value: unknown) => value,
    withSequence: (value: unknown) => value,
    withTiming: (value: unknown) => value,
  };
});
jest.mock("react-native-worklets", () => ({ scheduleOnRN: (run: (value: unknown) => void, value: unknown) => run(value) }));
jest.mock("expo-symbols", () => ({ SymbolView: () => null }));
jest.mock("@/features/sound/button-sound", () => ({ withButtonSound: (onPress: unknown) => onPress }));
type Mosaic = { tiles: { tile_index: number }[]; liftTiles?: number[]; revealed: boolean };
let mockMosaic: Mosaic;
jest.mock("@/features/map/tile-mosaic", () => ({
  TileMosaic: (props: Mosaic) => {
    mockMosaic = props;
    return null;
  },
}));

const PLAYER = "player-1";
const NAME = "Portrait of Sultan Mehmed II";

function section(open: number, values: Partial<JourneySection> = {}): JourneySection {
  const total = values.total_tiles ?? 9;
  return {
    section_id: "a",
    order_index: 1,
    grid_rows: 3,
    grid_cols: total / 3,
    total_tiles: total,
    status: open === total ? "completed" : "active",
    tiles_open: open,
    guessed_correctly: false,
    revealed: open === total,
    tiles: Array.from({ length: open }, (_, i) => ({ tile_index: i, url: `tile-${i}` })),
    chapters: [],
    next_chapter_id: null,
    can_guess: open > 0 && open < total,
    // The server never sends the name of a painting that is not revealed; here it does, to see that it stays unsaid.
    painting: { id: "p", width: 52, height: 70, title: NAME, artist: "Gentile Bellini", year: null, museum: null, description: null, full_image_url: "full" } as JourneySection["painting"],
    decorations: [],
    gate: null,
    name: null,
    ...values,
  };
}

let root: Root;
let scroll: { value: CardScroll };
const onGuess = jest.fn();
const onGuessWaiting = jest.fn();
const onOpenPainting = jest.fn();
const expand = jest.fn(() => {
  scroll.value = WIDE;
});

type Props = Partial<React.ComponentProps<typeof SectionCard>>;
async function show(shown: JourneySection, props: Props = {}) {
  await act(async () => {
    root.render(
      <SectionCard
        section={shown}
        number={1}
        theme={sectionTheme(0)}
        collapse={{ scroll, progress: { value: 0 }, expand, release: () => undefined } as unknown as CardCollapse}
        userId={PLAYER}
        calm
        holdReveal={false}
        onGuess={onGuess}
        onGuessWaiting={onGuessWaiting}
        onOpenPainting={onOpenPainting}
        onUrlExpired={() => undefined}
        {...props}
      />,
    );
  });
}
const small = () => {
  scroll.value = { compact: true, from: null };
};
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms));

type Node = { props: Record<string, unknown>; children: (Node | string)[] };
function nodes(node: unknown = root.container): Node[] {
  if (typeof node === "string") return [];
  const found = node as Node;
  return [found, ...found.children.flatMap(nodes)];
}
const byId = (id: string) => nodes().find((node) => node.props.testID === id);
const press = (id: string) => act(async () => void (byId(id)!.props.onClick as (event: unknown) => void)({ currentTarget: null, target: null }));
/** Everything drawn or told to a screen reader. */
const said = () => JSON.stringify(nodes().map((node) => [node.children.filter((child) => typeof child === "string"), node.props.accessibilityLabel, node.props.accessibilityHint]));

beforeEach(async () => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  scroll = { value: WIDE };
  root = createRoot();
  tileSeen.start(PLAYER, []);
});
afterEach(async () => {
  await act(async () => root.unmount());
  for (const id of ["a", "b", BASICS_SECTION_ID]) tileSeen.shown(PLAYER, { section_id: id, tiles: [] });
  jest.useRealTimers();
});

describe("the name", () => {
  it("is nowhere before the painting is known, wide or small", async () => {
    for (const shown of [section(0), section(1), section(8), section(0, { status: "locked" })]) {
      scroll.value = WIDE;
      await show(shown);
      expect(said()).toContain("Painting ?");
      expect(said()).not.toMatch(/Mehmed|Bellini/);
      small();
      await show(shown);
      await show(shown);
      expect(byId("card-body")).toBeDefined();
      expect(said()).not.toMatch(/Mehmed|Bellini/);
    }
  });

  it("is there with the artist once guessed or complete, unless the viewer says it first", async () => {
    for (const shown of [section(3, { revealed: true, guessed_correctly: true, can_guess: false }), section(9)]) {
      await show(shown);
      expect(said()).toContain(NAME);
      expect(said()).toContain("Gentile Bellini");
      await show(shown, { holdReveal: true });
      expect(said()).not.toMatch(/Mehmed|Bellini/);
    }
  });
});

describe("the progress", () => {
  it("is one bar and a count for any number of tiles; none in a locked section", async () => {
    for (const total of [9, 12, 24]) {
      const shown = section(3, { total_tiles: total });
      tileSeen.shown(PLAYER, shown);
      await show(shown);
      expect(said()).toContain(`3/${total}`);
      expect(said()).toContain(`3 of ${total} tiles open`);
    }
    await show(section(0, { status: "locked", can_guess: false }));
    expect(said()).not.toContain("0/9");
    expect(said()).toContain("Locked");
  });
});

describe("the small card", () => {
  beforeEach(small);

  it("becomes wide with a tap on it", async () => {
    await show(section(3));
    await press("card-body");
    expect(expand).toHaveBeenCalledTimes(1);
    expect(onOpenPainting).not.toHaveBeenCalled();
    await show(section(3));
    expect(byId("card-body")).toBeUndefined();
  });

  it("opens the guess with its magnifier, or says what the guess needs", async () => {
    await show(section(3));
    await press("card-guess");
    expect([onGuess.mock.calls.length, onGuessWaiting.mock.calls.length]).toEqual([1, 0]);

    await show(section(0));
    await press("card-guess");
    expect([onGuess.mock.calls.length, onGuessWaiting.mock.calls.length]).toEqual([1, 1]);
    expect(expand).not.toHaveBeenCalled();
  });

  it("has no magnifier with nothing to guess", async () => {
    for (const shown of [
      section(3, { revealed: true, guessed_correctly: true, can_guess: false }),
      section(9),
      section(0, { status: "locked" }),
      section(3, { section_id: BASICS_SECTION_ID, total_tiles: 24, can_guess: false }),
    ]) {
      await show(shown);
      expect(byId("card-body")).toBeDefined();
      expect(byId("card-guess")).toBeUndefined();
    }
  });

  it("stays small when it is about another section", async () => {
    for (const shown of [section(3), section(1, { section_id: "b" })]) tileSeen.shown(PLAYER, shown);
    await show(section(3));
    expect(said()).toContain("3/9");
    await show(section(1, { section_id: "b" }), { number: 2 });
    expect(byId("card-body")).toBeDefined();
    expect(said()).toContain("1/9");
    expect(said()).not.toContain("3/9");
  });

  it("calls the lessons by their name", async () => {
    await show(section(3, { section_id: BASICS_SECTION_ID, total_tiles: 24, can_guess: false }), { number: null });
    expect(byId("card-body")!.props.accessibilityLabel).toContain("Learn the Basics");
  });
});

describe("a new tile", () => {
  const drawn = () => mockMosaic.tiles.map((tile) => tile.tile_index);

  it("stays covered until the map is calm, then opens once", async () => {
    tileSeen.shown(PLAYER, section(3));
    await show(section(4), { calm: false });
    await wait(5000);
    expect(drawn()).toEqual([0, 1, 2]);
    expect(said()).toContain("3/9");

    await show(section(4));
    expect(drawn()).toEqual([0, 1, 2]);
    await wait(REVEAL_HOLD_MS);
    expect(drawn()).toEqual([0, 1, 2, 3]);
    expect(mockMosaic.liftTiles).toEqual([3]);
    expect(said()).toContain("4/9");

    // Another section and back, or the app opened anew: as it is.
    await show(section(0, { section_id: "b" }));
    await show(section(4));
    expect(drawn()).toEqual([0, 1, 2, 3]);
    await wait(5000);
    expect(mockMosaic.liftTiles).toEqual([]);
  });

  it("opens together with the others, on the small card too", async () => {
    small();
    tileSeen.shown(PLAYER, section(2));
    await show(section(5));
    await wait(REVEAL_HOLD_MS);
    expect(mockMosaic.liftTiles).toEqual([2, 3, 4]);
    expect(byId("card-body")).toBeDefined();
  });

  it("is not played when the map is left before it starts", async () => {
    tileSeen.shown(PLAYER, section(0));
    await show(section(1));
    await wait(REVEAL_HOLD_MS - 50);
    await show(section(1), { calm: false });
    await wait(5000);
    expect(newTiles(tileSeen.get(PLAYER), section(1))).toEqual([0]);
  });

  it("uncovers as soon as the phone has written it down, without the map being drawn again", async () => {
    tileSeen.shown(PLAYER, section(3));
    await show(section(4), { calm: false });
    expect(drawn()).toEqual([0, 1, 2]);
    await act(async () => tileSeen.shown(PLAYER, section(4)));
    expect(drawn()).toEqual([0, 1, 2, 3]);
  });

  it("nothing plays without new progress", async () => {
    tileSeen.shown(PLAYER, section(3));
    await show(section(3));
    await wait(5000);
    expect(mockMosaic.liftTiles).toEqual([]);
  });

  it("of a guessed painting only fills the bar: no cloth is left", async () => {
    const guessed = { revealed: true, guessed_correctly: true, can_guess: false };
    tileSeen.shown(PLAYER, section(3, guessed));
    await show(section(4, guessed));
    expect(mockMosaic.revealed).toBe(true);
    await wait(REVEAL_HOLD_MS);
    expect(mockMosaic.liftTiles).toBeUndefined();
    expect(said()).toContain("4/9");
  });
});
