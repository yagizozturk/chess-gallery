import { describe, expect, it } from "@jest/globals";

import type { JourneySection } from "@/api/types";
import { BLAST_MS, blastDelay, blastTotal } from "@/features/bonus/blast";
import { boostLeftMs, formatCountdown } from "@/features/bonus/boost";
import { type FamousGameEntry, famousGamePuzzle } from "@/features/bonus/famous-game";
import { prizeAfterHints } from "@/features/bonus/hint-prize";
import { WHEEL_GAMES, wheelStop } from "@/features/bonus/wheel";
import { BONUS_SIZE, buildMapRows, STEP_HEIGHT, STEP_SIZE } from "@/features/map/map-rows";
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
  // Only what the layout reads.
  const section = (steps: number, bonuses: [string, number][]) =>
    ({
      section_id: "s",
      gate: null,
      chapters: Array.from({ length: steps }, (_, i) => ({ chapter_id: `c${i + 1}`, order_index: i + 1 })),
      bonuses: bonuses.map(([placement_id, after_step]) => ({ placement_id, after_step, kind: "chest", status: "open" })),
    }) as unknown as JourneySection;
  const keys = (bonuses: [string, number][]) => buildMapRows([section(4, bonuses)], 393).map((row) => row.key);

  it("is a point of the route of its own, right above the step that opens it", () => {
    const rows = buildMapRows([section(4, [["chest", 2]])], 393);
    expect(rows.map((row) => row.key)).toEqual(["c4", "c3", "chest", "c2", "c1", "s:divider"]);
    const points = rows.flatMap((row) => (row.type === "step" || row.type === "bonus" ? [row] : []));
    expect(points.map((row) => row.slot)).toEqual([0, 1, 2, 3, 4]);
    expect(points.every((row) => row.points === 5)).toBe(true);
    // It leaves the steps their numbers.
    expect(points.flatMap((row) => (row.type === "step" ? [row.stepIndex] : []))).toEqual([3, 2, 1, 0]);
  });

  it("a section may have several", () => {
    expect(keys([["chest", 1], ["wheel", 3]])).toEqual(["c4", "wheel", "c3", "c2", "chest", "c1", "s:divider"]);
  });

  it("never stands above the final painting", () => {
    expect(keys([["chest", 4]])).toEqual(["c4", "c3", "c2", "c1", "s:divider"]);
  });

  it("is clear of the steps above and below it", () => {
    expect(BONUS_SIZE / 2 + STEP_SIZE / 2 + 12).toBeLessThanOrEqual(STEP_HEIGHT);
  });
});

describe("the bombs going off", () => {
  it("one after the other, all of them before the result", () => {
    expect(blastDelay(1)).toBeGreaterThan(blastDelay(0));
    for (const bombs of [1, 3, 7]) expect(blastTotal(bombs, false)).toBeGreaterThan(blastDelay(bombs - 1) + BLAST_MS);
    expect(blastTotal(7, false)).toBeLessThan(3000);
  });

  it("take no time without bombs or with Reduce Motion on", () => {
    expect(blastTotal(0, false)).toBe(blastTotal(5, true));
  });
});

describe("hints of a famous game", () => {
  const reward = { coins: 25, boost_minutes: 0, multiplier: 2, hint_cost: 3, min_coins: 5 };

  it("take a little off the prize, down to a floor", () => {
    expect([0, 1, 2, 7, 20].map((hints) => prizeAfterHints(reward, hints))).toEqual([25, 22, 19, 5, 5]);
  });

  it("never raise a small prize to the floor", () => {
    expect(prizeAfterHints({ ...reward, coins: 3 }, 4)).toBe(3);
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
