import type { Journey } from "@/api/types";
import type { OfflinePack, OfflinePackStep, QueuedAttempt } from "@/features/offline/types";

// The pack's rules on the device (specs/030-offline-play). Plain functions, tested without the app.
// The server builds the pack (whole paintings, at least min_steps); here: which step it holds, how many
// are left, when a new one is needed, and how a step is played.

/** A pack older than this is fetched again when online (new paintings, fresh URLs). */
export const PACK_MAX_AGE_MS = 24 * 60 * 60 * 1000;

export function packStep(pack: OfflinePack | null, chapterId: string): OfflinePackStep | null {
  return pack?.steps.find((step) => step.chapter_id === chapterId) ?? null;
}

/** Chapters solved offline, waiting for the sync. */
export function solvedInQueue(queue: QueuedAttempt[]): Set<string> {
  return new Set(queue.filter((attempt) => attempt.status === "completed").map((attempt) => attempt.chapterId));
}

/** The pack's steps not solved yet (on the server or in the queue), in order. */
export function remainingSteps(pack: OfflinePack | null, journey: Journey | undefined, queue: QueuedAttempt[]): OfflinePackStep[] {
  if (!pack) return [];
  const completed = new Set<string>();
  for (const section of journey?.sections ?? []) {
    for (const chapter of section.chapters) if (chapter.completed) completed.add(chapter.chapter_id);
  }
  const queued = solvedInQueue(queue);
  return pack.steps.filter((step) => !completed.has(step.chapter_id) && !queued.has(step.chapter_id));
}

/**
 * A new pack is needed (asked only online, with the queue empty): none yet, an old one, the step to play
 * is not in it, or fewer than min_steps are left of a pack that was full when it came (a pack that came
 * short already held every step the map has, so asking again gives the same).
 */
export function shouldRefreshPack(
  pack: OfflinePack | null,
  journey: Journey | undefined,
  currentChapterId: string | null,
  now: number = Date.now(),
): boolean {
  if (!pack) return true;
  if (now - new Date(pack.created_at).getTime() > PACK_MAX_AGE_MS) return true;
  const left = remainingSteps(pack, journey, []);
  if (currentChapterId !== null && !left.some((step) => step.chapter_id === currentChapterId)) return true;
  return pack.steps.length >= pack.min_steps && left.length < pack.min_steps;
}

export type PlayMode = "online" | "offline" | "unavailable";

/**
 * How a step is played: online (the server's flow) when connected with nothing waiting to sync; else from
 * the pack if it holds the step; else not at all until the connection is back. Steps solved offline wait
 * for the sync, so the server does not know the order yet: the next step is played from the pack too.
 */
export function playMode(online: boolean, queueLength: number, step: OfflinePackStep | null): PlayMode {
  if (online && queueLength === 0) return "online";
  return step ? "offline" : "unavailable";
}
