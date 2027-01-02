import { describe, expect, it } from "@jest/globals";

import { isStreakMilestone, nextStreakMilestone, streakCoins } from "@/features/puzzle/puzzle-streak-goal";

describe("isStreakMilestone", () => {
  it("celebrates 5, 10, 25, 50, 100 and every 50 after", () => {
    const hits = Array.from({ length: 260 }, (_, i) => i).filter(isStreakMilestone);
    expect(hits).toEqual([5, 10, 25, 50, 100, 150, 200, 250]);
  });
});

describe("nextStreakMilestone", () => {
  it("is the first milestone after the streak", () => {
    expect([0, 4, 5, 9, 10, 11, 24, 25, 49, 50, 99, 100, 149, 150].map(nextStreakMilestone)).toEqual([5, 5, 10, 10, 25, 25, 25, 50, 50, 100, 100, 150, 150, 200]);
  });
});

describe("streakCoins", () => {
  it("fills five coins toward 5", () => {
    expect(streakCoins(4, true)).toEqual({ goal: 5, left: 1, coins: ["done", "done", "done", "now", "ahead"] });
  });

  it("holds this solve's coin back until the tick", () => {
    expect(streakCoins(4, false).coins).toEqual(["done", "done", "done", "ahead", "ahead"]);
  });

  it("shows ten coins toward 10 at 5", () => {
    expect(streakCoins(5, true)).toEqual({
      goal: 10,
      left: 5,
      coins: ["done", "done", "done", "done", "now", "ahead", "ahead", "ahead", "ahead", "ahead"],
    });
  });

  it("far from the goal: this solve with its neighbours, a gap, the goal", () => {
    const far = ["done", "done", "done", "done", "now", "ahead", "ahead", "ahead", "gap", "ahead"];
    for (const [streak, goal] of [[10, 25], [11, 25], [25, 50], [50, 100], [100, 150], [150, 200]] as const) {
      expect(streakCoins(streak, true)).toEqual({ goal, left: goal - streak, coins: far });
    }
  });

  it("this solve is always there, in ten coins at the most", () => {
    for (let streak = 1; streak <= 320; streak++) {
      const { coins, goal, left } = streakCoins(streak, true);
      expect(coins.filter((coin) => coin === "now")).toHaveLength(1);
      expect(coins.length).toBeLessThanOrEqual(10);
      expect(left).toBe(goal - streak);
      // Without a gap the coins ahead are the ones left.
      if (!coins.includes("gap")) expect(coins.filter((coin) => coin === "ahead")).toHaveLength(left);
    }
  });
});
