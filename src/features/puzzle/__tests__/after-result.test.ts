import { describe, expect, it } from "@jest/globals";

import type { SaveAttemptResult } from "@/api/types";
import { afterResult } from "@/features/puzzle/after-result";

type Solve = { days?: number; first?: boolean; streak?: number; done?: boolean } & Partial<Omit<SaveAttemptResult, "streak">>;
const solve = ({ days = 3, first = false, streak = 1, done = false, ...rest }: Solve) =>
  ({
    clean: true,
    rated: true,
    section_completed: done,
    streak: { current: streak, best: streak },
    day_streak: { count: days, first_today: first, today: 0, week: [] },
    ...rest,
  }) as unknown as SaveAttemptResult;

describe("after the result", () => {
  const day = { kind: "day", count: 3 };
  const puzzle = { kind: "puzzle", count: 10 };

  // new title, the day's first solve, a streak of 10, the painting done → the screen, the toast.
  it.each([
    [false, false, false, false, null, null],
    [false, false, true, false, "puzzle", null],
    [false, true, false, false, "day", null],
    [false, true, true, false, "day", puzzle],
    [true, false, false, false, "title", null],
    [true, false, true, false, "title", puzzle],
    [true, true, false, false, "title", day],
    [true, true, true, false, "title", day],
    [false, false, false, true, null, null],
    [false, false, true, true, null, puzzle],
    [false, true, false, true, null, day],
    [false, true, true, true, null, day],
    [true, false, false, true, "title", null],
    [true, false, true, true, "title", puzzle],
    [true, true, false, true, "title", day],
    [true, true, true, true, "title", day],
  ])("title %s, day %s, ten %s, painting done %s: %s and %j", (title, first, ten, done, screen, news) => {
    expect(afterResult(solve({ first, streak: ten ? 10 : 1, done }), title)).toEqual({ screen, news });
  });

  it("the first day is no streak: neither a screen nor a toast, and the puzzle streak takes its place", () => {
    expect(afterResult(solve({ days: 1, first: true }), false)).toEqual({ screen: null, news: null });
    expect(afterResult(solve({ days: 1, first: true }), true)).toEqual({ screen: "title", news: null });
    expect(afterResult(solve({ days: 1, first: true, streak: 5 }), false)).toEqual({ screen: "puzzle", news: null });
    expect(afterResult(solve({ days: 2, first: true }), false)).toEqual({ screen: "day", news: null });
  });

  it("a streak is told only by a clean, rated solve the server knows", () => {
    for (const not of [{ clean: false }, { rated: false }, { pending: true }, { streak: 3 }, { streak: 15 }, { streak: 20 }]) {
      expect(afterResult(solve({ streak: 10, ...not }), false)).toEqual({ screen: null, news: null });
    }
    expect(afterResult(solve({ day_streak: null }), false).screen).toBeNull();
  });
});
