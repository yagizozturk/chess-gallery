import { describe, expect, it } from "@jest/globals";

import { levelOfRating } from "@/features/onboarding/levels";

describe("the level of a rating", () => {
  it("follows the Elo ranges the onboarding shows", () => {
    expect(levelOfRating(599)).toBe("beginner");
    expect(levelOfRating(600)).toBe("easy");
    expect(levelOfRating(999)).toBe("easy");
    expect(levelOfRating(1000)).toBe("medium");
    expect(levelOfRating(1399)).toBe("medium");
    expect(levelOfRating(1400)).toBe("hard");
    expect(levelOfRating(1799)).toBe("hard");
    expect(levelOfRating(1800)).toBe("expert");
    expect(levelOfRating(2600)).toBe("expert");
  });
});
