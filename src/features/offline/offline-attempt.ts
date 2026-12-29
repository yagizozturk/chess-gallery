import type { BrushOutcome, BrushState, Journey, PuzzleAssignment, SaveAttemptResult } from "@/api/types";
import type { OfflinePack, OfflinePackStep, QueuedAttempt } from "@/features/offline/types";

// An attempt played from the pack (specs/030-offline-play): the puzzle as start_puzzle_attempt would
// give it, the queue entry when it ends, and the result screen's data until the sync. Plain functions.

/** The pack's puzzle in the shape the player expects; the attempt id is the app's own (a UUID). */
export function offlineAssignment(step: OfflinePackStep, clientAttemptId: string, startedAt: Date): PuzzleAssignment {
  return {
    attempt_id: clientAttemptId,
    puzzle_id: step.puzzle.puzzle_id,
    puzzle_type: step.puzzle.puzzle_type,
    puzzle_rating: step.puzzle.puzzle_rating,
    theme_slug: step.puzzle.theme_slug,
    theme_title: step.puzzle.theme_title,
    start_fen: step.puzzle.start_fen,
    // The generated type says string; a puzzle without a setup move has null, as from the server.
    setup_move: step.puzzle.setup_move as string,
    moves: step.puzzle.moves,
    is_final: step.is_final,
    already_completed: false,
    started_at: startedAt.toISOString(),
  };
}

export type OfflineFinish = {
  clientAttemptId: string;
  status: QueuedAttempt["status"];
  durationMs: number;
  finishedAt: Date;
  moveOffsetsMs: number[];
  correctMoveCount: number;
  wrongMoveCount: number;
  hintCount: number;
  maxCorrectStreak: number;
  mistakeBefore?: boolean;
  hintsBefore?: number;
};

export function queuedAttempt(pack: OfflinePack, step: OfflinePackStep, finish: OfflineFinish): QueuedAttempt {
  return {
    clientAttemptId: finish.clientAttemptId,
    packId: pack.pack_id,
    chapterId: step.chapter_id,
    sectionId: step.section_id,
    puzzleId: step.puzzle.puzzle_id,
    status: finish.status,
    durationMs: Math.max(0, Math.round(finish.durationMs)),
    finishedAt: finish.finishedAt.toISOString(),
    moveOffsetsMs: finish.moveOffsetsMs.map((offset) => Math.max(0, Math.round(offset))),
    correctMoveCount: finish.correctMoveCount,
    wrongMoveCount: finish.wrongMoveCount,
    hintCount: finish.hintCount,
    maxCorrectStreak: finish.maxCorrectStreak,
    mistakeBefore: finish.mistakeBefore ?? false,
    hintsBefore: finish.hintsBefore ?? 0,
    brushRules: true,
    tileIndex: step.tile_index,
  };
}

/** What the sync will say of the attempt, as far as the app can tell: the kind, not the amount. */
export function offlineOutcome(attempt: QueuedAttempt, state: BrushState, hintFactors: number[] | undefined): BrushOutcome {
  if (state === "solved") return "replay";
  if (state === "lost") return "spent";
  if (attempt.status === "abandoned" || attempt.wrongMoveCount > 0 || attempt.mistakeBefore) return "loss";
  return hintFactors?.[attempt.hintCount + (attempt.hintsBefore ?? 0)] === 0 ? "hints" : "gain";
}

/**
 * The result screen of an attempt that ended offline: for a solve, the tile it opens, whether the
 * painting is now whole, the next step. Brushes and rating are not known until the sync (`pending`).
 * `journey` is the map before this attempt (the optimistic one, with the queue so far).
 */
export function offlineResult(
  journey: Journey | undefined,
  pack: OfflinePack,
  attempt: QueuedAttempt,
  state: BrushState = "open",
): SaveAttemptResult {
  const solved = attempt.status === "completed";
  const section = journey?.sections.find((s) => s.section_id === attempt.sectionId);
  const tilesOpen = (section?.tiles_open ?? 0) + (solved ? 1 : 0);
  const total = section?.total_tiles ?? Number.POSITIVE_INFINITY;
  const index = pack.steps.findIndex((step) => step.chapter_id === attempt.chapterId);
  const next = index >= 0 ? (pack.steps[index + 1]?.chapter_id ?? null) : null;
  return {
    attempt_id: attempt.clientAttemptId,
    clean: solved && attempt.wrongMoveCount === 0 && attempt.hintCount === 0,
    rated: false,
    duration_ms: attempt.durationMs,
    rating_before: null,
    rating_after: null,
    rating_delta: null,
    coins: {
      total: 0,
      puzzle: 0,
      lost: 0,
      outcome: offlineOutcome(attempt, state, journey?.brush_rules?.hint_factors),
      final_bonus: 0,
      full_collection: 0,
      achievements: 0,
      breakdown: null,
    },
    streak: {
      current: journey?.player.clean_streak ?? 0,
      best: journey?.player.clean_streak ?? 0,
    },
    chapter_completed: solved,
    section_completed: solved && tilesOpen >= total,
    revealed_tile_index: solved ? attempt.tileIndex : null,
    guess_unlocked: false,
    next_chapter_id: solved ? next : attempt.chapterId,
    achievements: [],
    day_streak: null,
    pending: true,
    quit: !solved,
  };
}
