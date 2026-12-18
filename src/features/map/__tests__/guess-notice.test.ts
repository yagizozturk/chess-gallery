import { describe, expect, it } from "@jest/globals";

import { announcesGuess, GUESS_NOTICE_TILES } from "@/features/map/guess-notice";

describe("announcesGuess", () => {
  it("announces when the solve opens the 4th tile", () => {
    expect(GUESS_NOTICE_TILES).toBe(4);
    expect(announcesGuess({ tiles_open: 4, can_guess: true })).toBe(true);
  });

  it("stays quiet before and after the 4th tile", () => {
    for (const tiles_open of [1, 2, 3, 5, 8]) expect(announcesGuess({ tiles_open, can_guess: true })).toBe(false);
  });

  it("stays quiet once the painting is guessed", () => {
    expect(announcesGuess({ tiles_open: 4, can_guess: false })).toBe(false);
  });
});
