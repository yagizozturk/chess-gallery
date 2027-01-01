import { beforeEach, describe, expect, it } from "@jest/globals";

import { createTileSeen, newTiles } from "@/features/map/tile-seen";
import { createMemoryStore, type KeyValueStore } from "@/lib/kv-store";

const section = (id: string, ...tiles: number[]) => ({ section_id: id, tiles: tiles.map((tile_index) => ({ tile_index, url: null })) });

let phone: KeyValueStore;
beforeEach(() => {
  phone = createMemoryStore();
});

describe("the tiles the card has shown", () => {
  it("what was open before is not new", () => {
    const seen = createTileSeen(() => phone);
    // Before the first look nothing is known, so nothing is new.
    expect(newTiles(seen.get("me"), section("a", 1, 2))).toEqual([]);
    seen.start("me", [section("a", 1, 2), section("b")]);
    expect(newTiles(seen.get("me"), section("a", 1, 2))).toEqual([]);
  });

  it("a new player's first tile is new", () => {
    const seen = createTileSeen(() => phone);
    seen.start("me", [section("a")]);
    expect(newTiles(seen.get("me"), section("a", 4))).toEqual([4]);
  });

  it("every tile is new once, several together, also after the app was closed", () => {
    const seen = createTileSeen(() => phone);
    seen.start("me", [section("a", 1)]);
    expect(newTiles(seen.get("me"), section("a", 1, 5, 7))).toEqual([5, 7]);
    seen.shown("me", section("a", 1, 5, 7));
    expect(newTiles(seen.get("me"), section("a", 1, 5, 7))).toEqual([]);

    const later = createTileSeen(() => phone);
    later.start("me", [section("a", 1, 5, 7, 8)]);
    expect(newTiles(later.get("me"), section("a", 1, 5, 7, 8))).toEqual([8]);
  });

  it("each section and each player has their own", () => {
    const seen = createTileSeen(() => phone);
    seen.start("me", []);
    seen.shown("me", section("a", 1));
    expect(newTiles(seen.get("me"), section("b", 1))).toEqual([1]);
    expect(newTiles(seen.get("me"), section("a", 1))).toEqual([]);
    expect(newTiles(seen.get("you"), section("a", 1))).toEqual([]);
  });
});
