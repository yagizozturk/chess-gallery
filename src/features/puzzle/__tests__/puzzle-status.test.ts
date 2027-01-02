import { describe, expect, it } from "@jest/globals";

import { hasSolvedTheme, puzzleStatus, type PuzzleMoment } from "@/features/puzzle/puzzle-status";
import i18n from "@/i18n";
import { en } from "@/i18n/en";

import themeFile from "../../../../scripts/lichess/lichess-theme-map.json";

// What the bubble says over a step's puzzle (specs/040-puzzle-screen-polish).

const themes = Object.values(themeFile.themeMap as Record<string, { slug: string; name: string; category: string }>);

const TURN: PuzzleMoment = {
  status: "playing",
  phase: "player",
  side: "w",
  lastFeedback: null,
  lastHint: null,
  wrongMoves: 0,
  hintsLeft: 2,
  restarted: false,
  theme: "fork",
};
const says = (moment: Partial<PuzzleMoment>) => puzzleStatus(i18n.t, { ...TURN, ...moment });
const solved = (theme: string | null) => says({ phase: "solved", status: "celebrating", lastFeedback: "correct", theme }).text;

describe("the puzzle's theme", () => {
  it("is said after the solve, in a sentence of its own", () => {
    expect(solved("fork")).toBe("Solved! That was a fork.");
    expect(solved("x_ray_attack")).toBe("Solved! That was an X-ray attack.");
    expect(solved("smothered_mate")).toBe("Solved! That was a smothered mate.");
    expect(solved("zugzwang")).toBe("Solved! That was zugzwang.");
  });

  it("is not said where it names no idea: a phase, an endgame, best move, an opening, none", () => {
    for (const slug of ["opening", "middlegame", "endgame", "rook_endgame", "best_move", "sicilian_defense", "toString", null]) {
      expect([slug, solved(slug)]).toEqual([slug, "Solved!"]);
    }
  });

  it("every theme of the puzzles is one or the other, and no sentence is left without a theme", () => {
    const silent = themes.filter(({ slug }) => !hasSolvedTheme(slug));
    expect(silent.filter(({ slug, category }) => !["phase", "endgame"].includes(category) && slug !== "best_move").map(({ slug }) => slug)).toEqual([]);
    const slugs = new Set(themes.map(({ slug }) => slug));
    expect(Object.keys(en.puzzle.solvedThemes).filter((slug) => !slugs.has(slug))).toEqual([]);
  });

  it("every sentence has the right article", () => {
    for (const sentence of Object.values(en.puzzle.solvedThemes)) {
      expect(sentence).toMatch(/^(That was|You) .+\.$/);
      // "An X-ray": said "eks".
      expect(sentence).not.toMatch(/\ba [aeio]/i);
      expect(sentence).not.toMatch(/\ban (?!x-ray)[^aeiou]/i);
    }
  });

  it("stays over the Master's words, and is never said before the solve", () => {
    expect(says({ phase: "solved", lastFeedback: "correct" })).toMatchObject({ keep: true, tone: "correct" });
    const before: Partial<PuzzleMoment>[] = [
      { status: "loading", phase: null },
      { status: "intro" },
      { status: "saving" },
      { phase: "opponent" },
      {},
      { restarted: true },
      { lastHint: 1 },
      { lastHint: 2 },
      { lastFeedback: "correct" },
      { lastFeedback: "wrong", wrongMoves: 1 },
      { lastFeedback: "wrong", wrongMoves: 3 },
      { lastFeedback: "moreHints", wrongMoves: 3 },
    ];
    for (const moment of before) expect(says(moment).text).not.toMatch(/fork/i);
  });

  it("is not said of another checkmate than the puzzle's", () => {
    expect(says({ phase: "solved", lastFeedback: "alternative" }).text).toBe(en.puzzle.status.alternative);
  });
});

describe("hints and wrong moves", () => {
  it("each hint says what it shows", () => {
    expect([says({ lastHint: 1 }).text, says({ lastHint: 2 }).text]).toEqual(["Look at this piece.", "Move it here."]);
  });

  it("the third wrong move offers a hint while there is one; the others say what they always did", () => {
    const wrong = (wrongMoves: number, hintsLeft: number) => says({ lastFeedback: "wrong", wrongMoves, hintsLeft }).text;
    expect([1, 2, 3, 4].map((n) => wrong(n, 1))).toEqual([
      en.puzzle.status.wrong,
      en.puzzle.status.wrong,
      "Would you like a hint?",
      en.puzzle.status.wrong,
    ]);
    expect(wrong(3, 0)).toBe(en.puzzle.status.wrong);
  });

  it("new hints are announced", () => {
    expect(says({ lastFeedback: "moreHints", wrongMoves: 3 }).text).toBe("Here are 2 more hints. You can do this!");
  });
});
