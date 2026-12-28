import { useSyncExternalStore } from "react";

import type { TitlePlace } from "@/features/titles/title-rules";
import { track } from "@/lib/analytics";
import { deviceStore, type KeyValueStore, readJson, writeJson } from "@/lib/kv-store";

// The last level and title the player has been shown (specs/035-title-bar), per player, on the device. The
// first time (a new install, or the update that brought titles) the level they already have is written down
// quietly: nothing of the past is celebrated. From then on a higher level is reported once
// (title_level_up), and a new title waits here until it has had its celebration: after a puzzle's result,
// or on the map when it came with a guess or a sync.

type Seen = { level: number; /** The last title celebrated (its place among the seven). */ title: number };

export function createTitleSeen(kv: () => KeyValueStore, report: (level: number) => void) {
  const key = (userId: string) => `titles.seen.${userId}`;
  const read = (userId: string) => readJson<Seen>(kv(), key(userId)) ?? null;
  const listeners = new Set<() => void>();
  const write = (userId: string, seen: Seen) => {
    writeJson(kv(), key(userId), seen);
    listeners.forEach((listener) => listener());
  };

  return {
    /** The level the server's total gives now. */
    note(userId: string, place: TitlePlace) {
      const seen = read(userId);
      if (!seen) write(userId, { level: place.level, title: place.title });
      else if (place.level > seen.level) {
        write(userId, { ...seen, level: place.level });
        report(place.level);
      }
    },
    /** The title has had its celebration. */
    celebrated(userId: string, place: TitlePlace) {
      const seen = read(userId);
      if (seen && place.title > seen.title) write(userId, { ...seen, title: place.title });
    },
    /** The title is new to the player and has not been celebrated. */
    isDue(userId: string, place: TitlePlace): boolean {
      const seen = read(userId);
      return seen !== null && place.title > seen.title;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const titleSeen = createTitleSeen(deviceStore, (level) => track("title_level_up", { level }));

/** Whether the player's title waits for its celebration. */
export function useTitleDue(userId: string | null, place: TitlePlace | null): boolean {
  return useSyncExternalStore(titleSeen.subscribe, () => (userId && place ? titleSeen.isDue(userId, place) : false));
}
