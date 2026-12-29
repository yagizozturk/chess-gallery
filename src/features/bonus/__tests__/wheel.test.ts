import { describe, expect, it } from "@jest/globals";

import type { JourneySection } from "@/api/types";
import { boostLeftMs, formatCountdown } from "@/features/bonus/boost";
import { WHEEL_GAMES, wheelStop } from "@/features/bonus/wheel";
import { wheelPlaces } from "@/features/bonus/wheel-places";
import { buildMapRows, STEP_HEIGHT, STEP_SIZE, WHEEL_SIZE } from "@/features/map/map-rows";

describe("wheelPlaces", () => {
  it("one wheel after step 5 of 9, two in 12 and 16", () => {
    expect(wheelPlaces(9)).toEqual([5]);
    expect(wheelPlaces(12)).toEqual([4, 8]);
    expect(wheelPlaces(16)).toEqual([5, 11]);
  });

  it("any other size: one under 12 steps, else two, never at the final painting", () => {
    expect(wheelPlaces(6)).toEqual([3]);
    expect(wheelPlaces(20)).toEqual([7, 13]);
    expect(wheelPlaces(1)).toEqual([]);
    for (let steps = 2; steps <= 40; steps++) {
      const places = wheelPlaces(steps);
      expect(places).toHaveLength(steps < 12 ? 1 : 2);
      expect(new Set(places).size).toBe(places.length);
      expect(places.every((step) => step >= 1 && step < steps)).toBe(true);
    }
  });
});

describe("the spinning wheel", () => {
  it("stops with the drawn slice under the pointer", () => {
    WHEEL_GAMES.forEach((_, slice) => {
      // The slice's middle, turned with the wheel, is at the top.
      const middle = (slice + 0.5) * (360 / WHEEL_GAMES.length);
      expect((middle + wheelStop(slice, WHEEL_GAMES.length, 5)) % 360).toBe(0);
    });
  });
});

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
    expect([15 * 60_000, 61_000, 200, 0].map(formatCountdown)).toEqual(["15:00", "1:01", "0:01", "0:00"]);
  });
});

describe("a wheel on the map", () => {
  // Only what the layout reads.
  const section = (steps: number, wheels: [string, number][]) =>
    ({
      section_id: "s",
      gate: null,
      chapters: Array.from({ length: steps }, (_, i) => ({ chapter_id: `c${i + 1}`, order_index: i + 1 })),
      wheels: wheels.map(([wheel_id, after_step]) => ({ wheel_id, after_step, status: "open" })),
    }) as unknown as JourneySection;
  const rowsOf = (wheels: [string, number][]) => buildMapRows([section(4, wheels)], 393);
  const keysOf = (wheels: [string, number][]) => rowsOf(wheels).map((row) => row.key);

  it("is a point of the route of its own, right above the step that opens it", () => {
    const rows = rowsOf([["w", 2]]);
    expect(rows.map((row) => row.key)).toEqual(["c4", "c3", "w", "c2", "c1", "s:divider"]);
    const points = rows.flatMap((row) => (row.type === "step" || row.type === "wheel" ? [row] : []));
    expect(points.map((row) => row.slot)).toEqual([0, 1, 2, 3, 4]);
    expect(points.every((row) => row.points === 5)).toBe(true);
    // The steps keep their numbers.
    expect(points.flatMap((row) => (row.type === "step" ? [row.stepIndex] : []))).toEqual([3, 2, 1, 0]);
  });

  it("a section may have several, none above the final painting", () => {
    expect(keysOf([["w1", 1], ["w2", 3]])).toEqual(["c4", "w2", "c3", "c2", "w1", "c1", "s:divider"]);
    expect(keysOf([["w", 4]])).toEqual(["c4", "c3", "c2", "c1", "s:divider"]);
  });

  it("is clear of the steps above and below it", () => {
    expect(WHEEL_SIZE / 2 + STEP_SIZE / 2 + 12).toBeLessThanOrEqual(STEP_HEIGHT);
  });
});
