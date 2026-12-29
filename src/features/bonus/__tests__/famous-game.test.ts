import { describe, expect, it } from "@jest/globals";
import { Chess } from "chess.js";

import games from "../../../../assets/bonus/famous-games.json";
import { famousGame, type FamousGameEntry, plyOf } from "@/features/bonus/famous-game";

const entry = (key: string) => (games as FamousGameEntry[]).find((game) => game.key === key)!;
const OPERA = entry("morphy-opera-1858");

describe("plyOf", () => {
  it("counts the moves before the named one", () => {
    expect(plyOf("1w")).toBe(0);
    expect(plyOf("1b")).toBe(1);
    expect(plyOf("16w")).toBe(30);
  });

  it("refuses anything else", () => {
    expect(() => plyOf("16")).toThrow('from is "16"');
  });
});

describe("famousGame", () => {
  it("cuts the game where the player takes over", () => {
    const { moves, firstPly } = famousGame(OPERA);
    expect(moves).toHaveLength(33);
    expect(firstPly).toBe(30);
    expect(moves.slice(firstPly)).toEqual(["b3b8", "d7b8", "d1d8"]);
  });

  it("refuses a move that cannot be played", () => {
    expect(() => famousGame({ moves: "1. e4 e5 2. Ke3", from: "1w" })).toThrow();
  });

  it("refuses a game that ends on the other side's move, or before the player's first one", () => {
    expect(() => famousGame({ ...OPERA, from: "16b" })).toThrow("the last move must be the player's");
    expect(() => famousGame({ ...OPERA, from: "20w" })).toThrow("from is past the end");
  });

  it("asks for two to five moves", () => {
    expect(() => famousGame({ ...OPERA, from: "17w" })).toThrow("1 moves to find");
    expect(() => famousGame({ ...OPERA, from: "12w" })).toThrow("6 moves to find");
  });

  it("names the moves that mate as well as the last one", () => {
    expect(famousGame(OPERA).otherMates).toEqual([]);
    // 41... Rc2# in the game; 41... Ba3# mates too.
    expect(famousGame(entry("byrne-fischer-1956")).otherMates).toEqual(["b4a3"]);
  });
});

describe("assets/bonus/famous-games.json", () => {
  it.each((games as FamousGameEntry[]).map((game) => [game.key, game] as const))("%s can be played", (_, game) => {
    const { moves, firstPly } = famousGame(game);
    const chess = new Chess();
    for (const move of moves) chess.move(move);
    expect((moves.length - firstPly) % 2).toBe(1);
    expect(new Set(game.sources).size).toBeGreaterThanOrEqual(2);
  });
});
