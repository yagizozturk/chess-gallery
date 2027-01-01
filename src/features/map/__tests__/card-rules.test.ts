import { describe, expect, it } from "@jest/globals";

import type { JourneySection } from "@/api/types";
import { BASICS_SECTION_ID } from "@/features/basics/basics-section";
import {
  CARD_SPACE,
  cardHeight,
  type CardScroll,
  COLLAPSE_AFTER,
  COMPACT_HEIGHT,
  COMPACT_PAINTING,
  dragBegan,
  guessChance,
  letGo,
  paintingPlaces,
  scrolled,
  WIDE,
  WIDE_HEIGHT,
} from "@/features/map/card-rules";

/** The list moved through these positions. */
const through = (card: CardScroll, ...positions: number[]) => positions.reduce(scrolled, card);

describe("the card gets out of the way of the player's scroll", () => {
  it("after 40 to 60 points, either way, not before", () => {
    expect(COLLAPSE_AFTER).toBeGreaterThanOrEqual(40);
    expect(COLLAPSE_AFTER).toBeLessThanOrEqual(60);
    for (const way of [1, -1]) {
      const dragged = dragBegan(WIDE, 1000);
      expect(through(dragged, 1000 + way * (COLLAPSE_AFTER - 1)).compact).toBe(false);
      expect(through(dragged, 1000 + way * COLLAPSE_AFTER).compact).toBe(true);
    }
  });

  it("counts from where the finger took the list, and a little back and forth is not enough", () => {
    expect(through(dragBegan(WIDE, 500), 530, 505, 470, 500).compact).toBe(false);
    // Two short drags are two drags.
    const first = letGo(through(dragBegan(WIDE, 500), 530));
    expect(through(dragBegan(first, 530), 560).compact).toBe(false);
  });

  it("follows the throw after the finger, until it ends", () => {
    const thrown = through(dragBegan(WIDE, 0), 20);
    expect(through(thrown, 300).compact).toBe(true);
    expect(through(letGo(thrown), 300).compact).toBe(false);
  });

  it("stays wide while the app moves the list", () => {
    expect(through(WIDE, 0, 400, 2000)).toBe(WIDE);
    // A glide that starts during a throw takes the list over.
    expect(through(letGo(dragBegan(WIDE, 0)), 2000).compact).toBe(false);
  });

  it("stays small through taps, drags and the app's own scrolls", () => {
    const small = through(dragBegan(WIDE, 0), 100);
    expect(through(letGo(small), 900).compact).toBe(true);
    expect(dragBegan(small, 40).compact).toBe(true);
  });

  it("made wide by hand, it stays wide until the next drag", () => {
    // `expand` puts WIDE back, in the middle of a throw too.
    expect(through(WIDE, 300, 600).compact).toBe(false);
    expect(through(dragBegan(WIDE, 600), 600 - COLLAPSE_AFTER).compact).toBe(true);
  });
});

describe("guessChance", () => {
  const section = (values: Partial<JourneySection>) =>
    ({ section_id: "a", status: "active", revealed: false, can_guess: false, guessed_correctly: false, ...values }) as JourneySection;

  it("is there while the painting can be guessed", () => {
    expect(guessChance(section({ can_guess: true }))).toBe("ready");
  });
  it("waits for the first tile", () => {
    expect(guessChance(section({ tiles_open: 0 }))).toBe("waiting");
  });
  it("is gone once guessed or complete, in a locked section and in the lessons", () => {
    expect(guessChance(section({ revealed: true, guessed_correctly: true }))).toBeNull();
    expect(guessChance(section({ revealed: true, status: "completed" }))).toBeNull();
    expect(guessChance(section({ status: "locked" }))).toBeNull();
    expect(guessChance(section({ section_id: BASICS_SECTION_ID }))).toBeNull();
  });
});

describe("the painting's way to the small card", () => {
  it("ends inside a square on the left, for tall and wide paintings", () => {
    for (const cardWidth of [343, 408]) {
      for (const frame of [{ width: 66, height: 96 }, { width: 86, height: 58 }]) {
        const { left, top, moveX, moveY, scale } = paintingPlaces(cardWidth, frame, 16);
        expect(Math.max(frame.width, frame.height) * scale).toBeCloseTo(COMPACT_PAINTING);
        expect(left + frame.width + 16).toBe(cardWidth);
        expect(left + frame.width / 2 + moveX).toBe(37);
        expect(top + frame.height / 2 + moveY).toBe(33);
      }
    }
  });
});

it("the small card is 68 to 76 points high, and the list keeps room for the wide one", () => {
  expect(COMPACT_HEIGHT).toBeGreaterThanOrEqual(68);
  expect(COMPACT_HEIGHT).toBeLessThanOrEqual(76);
  expect(CARD_SPACE).toBeGreaterThan(WIDE_HEIGHT);
});

it("the card goes from its wide height to its small one", () => {
  expect([0, 0.5, 1].map(cardHeight)).toEqual([WIDE_HEIGHT, (WIDE_HEIGHT + COMPACT_HEIGHT) / 2, COMPACT_HEIGHT]);
});
