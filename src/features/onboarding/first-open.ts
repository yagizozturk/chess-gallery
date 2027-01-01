import { router } from "expo-router";
import { useEffect, useSyncExternalStore } from "react";

import type { Journey } from "@/api/types";
import { LESSONS } from "@/features/basics/lessons";
import { currentChapterId } from "@/features/map/map-rows";

// Right after the level is saved the first puzzle opens by itself instead of the map (specs/037-first-open),
// or the first lesson for a player new to chess (specs/038-learn-the-basics).
// Once: the mark is in memory only, so an app closed before that opens on the map, and signing in to an
// account never sets it. Until the puzzle covers the map, the map, the tab bar and the offline pack wait:
// the player sees no map, and the pack's download does not hold the puzzle up on the server.

/** From the push to the puzzle covering the whole screen (it slides up), with room to spare. */
export const COVERED_MS = 1000;

type FirstOpen = "puzzle" | "lesson";

let waiting = false;
let opened = false;
let opens: FirstOpen = "puzzle";
const listeners = new Set<() => void>();

function setWaiting(next: boolean) {
  waiting = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** The level was saved just now. Called before the profile says so, because that brings the map. */
export function startFirstOpen(what: FirstOpen = "puzzle"): void {
  opened = false;
  opens = what;
  setWaiting(true);
}

/** The player has solved at least one step. */
export function hasSolved(journey: Journey): boolean {
  return journey.sections.some((section) => section.chapters.some((chapter) => chapter.completed));
}

/** The step of the first puzzle; null for a player who has solved one. */
export function firstStep(journey: Journey): { chapterId: string; sectionId: string } | null {
  const chapterId = hasSolved(journey) ? null : currentChapterId(journey);
  const section = journey.sections.find(({ chapters }) => chapters.some((chapter) => chapter.chapter_id === chapterId));
  return chapterId && section ? { chapterId, sectionId: section.section_id } : null;
}

/** The first puzzle is about to open: what it covers waits. */
export function useFirstOpenWaiting(): boolean {
  return useSyncExternalStore(subscribe, () => waiting);
}

/**
 * On the map's screen: opens the first puzzle as soon as the journey is there, a lesson at once (it is on
 * the phone). True while the map waits.
 */
export function useFirstOpen(journey: Journey | undefined): boolean {
  const waits = useFirstOpenWaiting();
  useEffect(() => {
    if (!waits || opened || (opens === "puzzle" && !journey)) return;
    opened = true;
    if (opens === "lesson") {
      router.push({ pathname: "/lesson/[lessonId]", params: { lessonId: LESSONS[0]!.id } });
    } else {
      const step = firstStep(journey!);
      if (!step) {
        setWaiting(false);
        return;
      }
      router.push({ pathname: "/puzzle/[chapterId]", params: step });
    }
    setTimeout(() => setWaiting(false), COVERED_MS);
  }, [waits, journey]);
  return waits;
}
