import { useSyncExternalStore } from "react";

import type { JourneySection } from "@/api/types";
import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// The tiles the section card has already shown open (specs/039-collapsing-section-card), per player, on the
// device. The first time (a new install, or the update that brought this) the tiles open by then are
// written down quietly. From then on a tile that is not here is new: the card opens it in front of the
// player, once. A section without an entry has shown none.

export type TilesSeen = Readonly<Record<string, readonly number[]>>;
type Tiles = Pick<JourneySection, "section_id" | "tiles">;

const indexes = (section: Tiles) => section.tiles.map((tile) => tile.tile_index);

/** The section's open tiles the player has not seen open on the card. Nothing known of the player: none. */
export function newTiles(seen: TilesSeen | null, section: Tiles): number[] {
  if (!seen) return [];
  const shown = seen[section.section_id] ?? [];
  return indexes(section).filter((index) => !shown.includes(index));
}

export function createTileSeen(kv: () => KeyValueStore) {
  const known = new Map<string, TilesSeen | null>();
  const listeners = new Set<() => void>();
  const key = (userId: string) => `card.tiles.${userId}`;
  /** null: nothing is known of this player yet. The same object until it changes. */
  const get = (userId: string): TilesSeen | null => {
    if (!known.has(userId)) known.set(userId, readJson<TilesSeen>(kv(), key(userId)) ?? null);
    return known.get(userId) ?? null;
  };
  const write = (userId: string, seen: TilesSeen) => {
    writeJson(kv(), key(userId), seen);
    known.set(userId, seen);
    listeners.forEach((listener) => listener());
  };

  return {
    get,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    /** Writes down what is open now, if nothing is known of this player yet. */
    start(userId: string, sections: readonly Tiles[]) {
      if (get(userId)) return;
      write(userId, Object.fromEntries(sections.filter((s) => s.tiles.length > 0).map((s) => [s.section_id, indexes(s)])));
    },
    /** All the tiles open now have been shown. */
    shown(userId: string, section: Tiles) {
      write(userId, { ...get(userId), [section.section_id]: indexes(section) });
    },
  };
}

export const tileSeen = createTileSeen(deviceStore);

/** What the card has shown this player; changes as soon as it is written. */
export function useTilesSeen(userId: string | null): TilesSeen | null {
  return useSyncExternalStore(tileSeen.subscribe, () => (userId ? tileSeen.get(userId) : null));
}
