import { describe, expect, it } from "@jest/globals";

import { isStreakMilestone, nextStreakMilestone, streakCoins } from "@/features/puzzle/puzzle-streak-goal";

describe("isStreakMilestone", () => {
  it("celebrates 3, 5, 10 and every 5 after", () => {
    const hits = Array.from({ length: 40 }, (_, i) => i).filter(isStreakMilestone);
    expect(hits).toEqual([3, 5, 10, 15, 20, 25, 30, 35]);
  });
});

describe("nextStreakMilestone", () => {
  it("is the first milestone after the streak", () => {
    expect([0, 1, 2, 3, 4, 5, 9, 10, 14, 15].map(nextStreakMilestone)).toEqual([3, 3, 3, 5, 5, 10, 10, 15, 15, 20]);
  });
});

describe("streakCoins", () => {
  it("fills five coins toward 5 at a streak of 3", () => {
    expect(streakCoins(3, true)).toEqual({ goal: 5, left: 2, coins: ["done", "done", "now", "ahead", "ahead"] });
  });

  it("holds this solve's coin back until the tick", () => {
    expect(streakCoins(3, false).coins).toEqual(["done", "done", "ahead", "ahead", "ahead"]);
  });

  it("shows ten coins toward 10 at 5", () => {
    const { goal, left, coins } = streakCoins(5, true);
    expect([goal, left]).toEqual([10, 5]);
    expect(coins).toEqual(["done", "done", "done", "done", "now", "ahead", "ahead", "ahead", "ahead", "ahead"]);
  });

  it("shows the ten puzzles ending at the goal past 10", () => {
    const { goal, left, coins } = streakCoins(15, true);
    expect([goal, left]).toEqual([20, 5]);
    expect(coins.filter((coin) => coin === "done")).toHaveLength(4);
    expect(coins[4]).toBe("now");
    expect(coins).toHaveLength(10);
  });
});
