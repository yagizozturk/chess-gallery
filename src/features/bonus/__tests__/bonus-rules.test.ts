import { describe, expect, it } from "@jest/globals";

import { boostLeftMs, formatCountdown } from "@/features/bonus/boost";
import { type FamousGameEntry, famousGamePuzzle } from "@/features/bonus/famous-game";
import { WHEEL_GAMES, wheelStop } from "@/features/bonus/wheel";
import { BONUS_SIZE, bonusCenterX, figureSpot, MAX_FIGURE, sidePlaces, STEP_SIZE, stepCenterX } from "@/features/map/map-rows";
import { createPuzzle } from "@/features/puzzle/engine/puzzle-engine";

import famousGames from "../../../../assets/bonus/famous-games.json";

describe("the x2's countdown", () => {
  const boost = { multiplier: 2, now: "2026-12-27T10:00:00Z", ends_at: "2026-12-27T10:15:00Z" };

  it("counts from the server's clock, whatever the phone's says", () => {
    const fetchedAt = 5_000_000; // a phone years behind
    expect(boostLeftMs(boost, fetchedAt, fetchedAt)).toBe(15 * 60_000);
    expect(boostLeftMs(boost, fetchedAt, fetchedAt + 60_000)).toBe(14 * 60_000);
    expect(boostLeftMs(boost, fetchedAt, fetchedAt + 16 * 60_000)).toBe(0);
  });

  it("is 0 without one", () => {
    expect(boostLeftMs(null, 0, 0)).toBe(0);
    expect(boostLeftMs(undefined, 0, 0)).toBe(0);
  });

  it("reads m:ss", () => {
    expect(formatCountdown(15 * 60_000)).toBe("15:00");
    expect(formatCountdown(61_000)).toBe("1:01");
    expect(formatCountdown(200)).toBe("0:01");
    expect(formatCountdown(0)).toBe("0:00");
  });
});

describe("the wheel", () => {
  it("stops with the drawn slice under the pointer", () => {
    WHEEL_GAMES.forEach((_, slice) => {
      // The slice's middle, turned with the wheel, is at the top.
      const middle = (slice + 0.5) * (360 / WHEEL_GAMES.length);
      expect((middle + wheelStop(slice, WHEEL_GAMES.length, 5)) % 360).toBe(0);
    });
  });
});

describe("a bonus on the map", () => {
  const widths = [320, 375, 393, 430];
  const grids = [9, 12, 16];

  it("stays on the screen and clear of its step", () => {
    for (const width of widths) {
      for (const steps of grids) {
        for (let slot = 1; slot < steps; slot++) {
          const x = bonusCenterX(slot, steps, width)!;
          expect(x - BONUS_SIZE / 2).toBeGreaterThanOrEqual(4);
          expect(x + BONUS_SIZE / 2).toBeLessThanOrEqual(width - 4);
          expect(Math.abs(x - stepCenterX(slot, steps, width))).toBeGreaterThanOrEqual((STEP_SIZE + BONUS_SIZE) / 2 + 8);
        }
      }
    }
  });

  it("has none beside the final painting", () => {
    expect(bonusCenterX(0, 9, 393)).toBeNull();
  });

  it("never stands on a figure where the script puts it", () => {
    // after_step as in scripts/generate-bonus-games.ts (placesIn).
    for (const width of widths) {
      for (const steps of grids) {
        for (const afterStep of [Math.round(steps * 0.4), Math.round(steps * 0.8)]) {
          const slot = steps - afterStep;
          const x = bonusCenterX(slot, steps, width)!;
          sidePlaces(steps, width).forEach((_, bend) => {
            const spot = figureSpot(steps, width, bend, 1, undefined, MAX_FIGURE);
            if (!spot) return;
            // From the top of the section: a step row is 96 high, the final one 176 (map-rows.ts).
            const rowTop = (s: number) => (s === 0 ? 0 : 176 + (s - 1) * 96);
            const top = rowTop(spot.slot) + spot.top;
            const y = rowTop(slot) + 48;
            const apart =
              x + BONUS_SIZE / 2 <= spot.left ||
              x - BONUS_SIZE / 2 >= spot.left + spot.width ||
              y + BONUS_SIZE / 2 <= top ||
              y - BONUS_SIZE / 2 >= top + spot.height;
            expect({ width, steps, slot, bend, apart }).toEqual({ width, steps, slot, bend, apart: true });
          });
        }
      }
    }
  });
});

describe("famous games", () => {
  const opera = (famousGames as FamousGameEntry[]).find((game) => game.key === "morphy-opera-1858")!;

  it("cuts the puzzle out of the game", () => {
    expect(famousGamePuzzle(opera)).toMatchObject({ setupMove: "f6d7", moves: "b3b8 d7b8 d1d8" });
  });

  it("every game of the list is playable", () => {
    for (const game of famousGames as FamousGameEntry[]) {
      const puzzle = famousGamePuzzle(game);
      expect(() => createPuzzle(puzzle)).not.toThrow();
    }
  });

  it("refuses a wrong move, a place past the end and a move of the other side", () => {
    expect(() => famousGamePuzzle({ moves: "1. e4 e5 2. Ke3", from: "2w" })).toThrow();
    expect(() => famousGamePuzzle({ moves: "1. e4 e5", from: "4w" })).toThrow();
    expect(() => famousGamePuzzle({ moves: "1. e4 e5 2. Nf3 Nc6", from: "1w", to: "2b" })).toThrow();
    expect(() => famousGamePuzzle({ moves: "1. e4 e5", from: "first" })).toThrow();
  });

  it("starts from the first position when the player has the first move", () => {
    expect(famousGamePuzzle({ moves: "1. e4 e5 2. Nf3 Nc6", from: "1w" })).toMatchObject({ setupMove: null, moves: "e2e4 e7e5 g1f3" });
  });
});
