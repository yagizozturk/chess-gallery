import type { BasicsRecord } from "@/api/basics";
import { type Lesson, LESSONS } from "@/features/basics/lessons";
import type { BasicsProgress } from "@/features/basics/store";

/** What "Learn the Basics" is to the player (specs/038-learn-the-basics). */
export type BasicsState =
  /** Not known yet: the phone has nothing and the server is being asked. */
  | { kind: "loading" }
  /** Not theirs: they chose another level. */
  | { kind: "none" }
  /** Theirs, and everything else waits behind it. done: the lessons done so far. */
  | { kind: "active"; done: readonly string[] }
  | { kind: "finished" }
  | { kind: "skipped" };

/**
 * From what the phone kept and what the server knows. The phone is enough on the one they play on. On
 * another phone the server knows how the lessons ended, or, not over yet, that the player is new to chess:
 * the lessons then start over, because how far they were stayed on the first phone.
 */
export function resolveBasics({
  progress,
  beginner,
  server,
  asking,
}: {
  progress: BasicsProgress | null;
  /** The player's start level is beginner: no other level ever has the lessons. */
  beginner: boolean;
  /** undefined: no answer (yet, offline, an error). */
  server: BasicsRecord | undefined;
  /** The first answer is on its way. */
  asking: boolean;
}): BasicsState {
  if (!beginner) return { kind: "none" };
  const outcomes = [progress?.outcome, server?.outcome];
  if (outcomes.includes("finished")) return { kind: "finished" };
  if (outcomes.includes("skipped")) return { kind: "skipped" };
  if (progress) return { kind: "active", done: progress.done };
  if (server) return server.newToChess ? { kind: "active", done: [] } : { kind: "none" };
  return { kind: asking ? "loading" : "none" };
}

/** The lesson to play next; null when there is none left. */
export function nextLesson(done: readonly string[]): Lesson | null {
  return LESSONS.find(({ id }) => !done.includes(id)) ?? null;
}

/** Whether a lesson may be opened: the next one, and any that is done. */
export function canOpenLesson(state: BasicsState, lessonId: string): boolean {
  if (state.kind === "finished") return true;
  return state.kind === "active" && (state.done.includes(lessonId) || nextLesson(state.done)?.id === lessonId);
}
