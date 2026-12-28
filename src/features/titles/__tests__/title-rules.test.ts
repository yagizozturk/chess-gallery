import { describe, expect, it } from "@jest/globals";

import { RULES } from "@/features/titles/__tests__/rules-fixture";
import { brushesLeft, estimateLoss, fillAt, fillLegs, hintFactor, placeAt, placeOfLevel, roadRowOf, titleRoad } from "@/features/titles/title-rules";

const THRESHOLDS = RULES.titles.flatMap((title) => title.thresholds);

describe("placeAt", () => {
  it("starts each of the 21 levels on its threshold, not one brush before", () => {
    THRESHOLDS.forEach((from, index) => {
      expect(placeAt(from, RULES)).toMatchObject({ level: index + 1, from, title: Math.floor(index / 3), tier: (index % 3) + 1, stars: 0 });
      if (index > 0) expect(placeAt(from - 1, RULES).level).toBe(index);
    });
  });

  it("gives a star every 3000 brushes after the last tier, without end", () => {
    expect(placeAt(21999, RULES)).toMatchObject({ level: 21, stars: 0, from: 19000, to: 22000 });
    expect(placeAt(22000, RULES)).toMatchObject({ level: 22, stars: 1, from: 22000, to: 25000, slug: "legend" });
    expect(placeAt(19000 + 3000 * 40 + 5, RULES)).toMatchObject({ level: 61, stars: 40 });
  });

  it("agrees with the level number the leaderboard gives", () => {
    for (const total of [0, 19, 20, 450, 18999, 19000, 22000, 100000]) {
      const place = placeAt(total, RULES);
      expect(placeOfLevel(place.level, RULES)).toEqual(place);
    }
  });
});

describe("the tube", () => {
  it("is empty on the threshold and says what is left", () => {
    const place = placeAt(450, RULES);
    expect(fillAt(450, place)).toBe(0);
    expect(fillAt(550, place)).toBe(0.5);
    expect(brushesLeft(550, place)).toBe(100);
  });

  it("moves within a level, up or down", () => {
    expect(fillLegs(120, 160, RULES)).toEqual([{ level: 4, from: 0, to: 0.5 }]);
    expect(fillLegs(160, 140, RULES)).toEqual([{ level: 4, from: 0.5, to: 0.25 }]);
  });

  it("fills, empties and goes on in the next level", () => {
    expect(fillLegs(110, 140, RULES)).toEqual([
      { level: 3, from: 50 / 60, to: 1 },
      { level: 4, from: 0, to: 0.25 },
    ]);
    expect(fillLegs(10, 90, RULES)).toHaveLength(3);
    // Exactly on the next threshold: the new tube is empty.
    expect(fillLegs(110, 120, RULES).at(-1)).toEqual({ level: 4, from: 0, to: 0 });
  });
});

describe("estimateLoss", () => {
  it("follows the server's formula", () => {
    expect(estimateLoss(550, 1500, 1500, RULES)).toBe(5);
    expect(estimateLoss(550, 1900, 1500, RULES)).toBe(8); // 1.5 at most: 7.5 rounds up
    expect(estimateLoss(550, 1000, 1900, RULES)).toBe(3); // 0.5 at least: 2.5 rounds up
    expect(estimateLoss(23000, 1500, 1500, RULES)).toBe(10);
  });

  it("stops on the level's threshold", () => {
    expect(estimateLoss(452, 1500, 1500, RULES)).toBe(2);
    expect(estimateLoss(450, 1500, 1500, RULES)).toBe(0);
    expect(estimateLoss(22001, 1500, 1500, RULES)).toBe(1);
  });
});

describe("hintFactor", () => {
  it("is half after the first hint, nothing after the second", () => {
    expect([hintFactor(0, RULES), hintFactor(1, RULES), hintFactor(2, RULES), hintFactor(0, undefined)]).toEqual([0.5, 0, null, null]);
  });
});

describe("titleRoad", () => {
  const road = (total: number) => titleRoad(placeAt(total, RULES), RULES);

  it("opens the player's title into its levels and keeps the others to where they begin", () => {
    // 501 brushes: Journeyman, 149 from Colorist at 650.
    expect(road(501).map((step) => [step.place.slug, step.place.from, step.exact, step.state])).toEqual([
      ["legend", 12000, false, "ahead"],
      ["maestro", 5800, false, "ahead"],
      ["master", 2700, false, "ahead"],
      ["painter", 1200, false, "ahead"],
      ["journeyman", 900, true, "ahead"],
      ["journeyman", 650, true, "ahead"],
      ["journeyman", 450, true, "current"],
      ["apprentice", 120, false, "passed"],
      ["visitor", 0, false, "passed"],
    ]);
  });

  it("always has nine rows, one of them the player's, and one ahead", () => {
    for (const total of [0, 60, 300, 2100, 12000, 15000, 19000, 22000, 60000]) {
      const steps = road(total);
      expect(steps).toHaveLength(9);
      expect(steps.filter((step) => step.state === "current")).toHaveLength(1);
      expect(steps[0]!.state).toBe("ahead");
    }
  });

  it("goes on with the stars after the last tier", () => {
    expect(road(19500).slice(0, 3).map((step) => step.place.from)).toEqual([22000, 19000, 15000]);
    expect(road(25100).slice(0, 3).map((step) => step.place.stars)).toEqual([3, 2, 1]);
  });

  it("finds the row a climb starts on: the level's own, or the title's before", () => {
    expect(roadRowOf(placeAt(460, RULES).level, road(660))).toBe(6);
    // Illustrator (Apprentice's third) to Journeyman: from the apprentice's one row.
    expect(roadRowOf(placeAt(440, RULES).level, road(455))).toBe(7);
    // Two titles in one go (a big bonus).
    expect(roadRowOf(placeAt(10, RULES).level, road(455))).toBe(8);
  });
});
