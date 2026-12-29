import { unwrap } from "@/api/errors";
import type { OfflinePack, QueuedAttempt, SyncResponse } from "@/features/offline/types";
import type { Json } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

/** get_offline_pack: reserves the next steps' puzzles (at least offline_pack_min_steps, whole paintings). */
export async function fetchOfflinePack(): Promise<OfflinePack> {
  return unwrap(await supabase.rpc("get_offline_pack")) as unknown as OfflinePack;
}

/** At most this many attempts per call (the server takes 200). */
export const SYNC_BATCH = 50;

/** sync_offline_attempts: the queue, in order. */
export async function syncOfflineAttempts(attempts: QueuedAttempt[]): Promise<SyncResponse> {
  const payload = attempts.map((attempt) => ({
    client_attempt_id: attempt.clientAttemptId,
    pack_id: attempt.packId,
    chapter_id: attempt.chapterId,
    puzzle_id: attempt.puzzleId,
    status: attempt.status,
    duration_ms: Math.max(0, Math.round(attempt.durationMs)),
    finished_at: attempt.finishedAt,
    move_offsets_ms: attempt.moveOffsetsMs.map((offset) => Math.max(0, Math.round(offset))),
    correct_move_count: attempt.correctMoveCount,
    wrong_move_count: attempt.wrongMoveCount,
    hint_count: attempt.hintCount,
    max_correct_streak: attempt.maxCorrectStreak,
    mistake_before: attempt.mistakeBefore ?? false,
    hints_before: attempt.hintsBefore ?? 0,
    // Not in an attempt that version 1.0 left in the queue: it stays under that version's rules.
    brush_rules: attempt.brushRules ?? false,
  }));
  return unwrap(await supabase.rpc("sync_offline_attempts", { p_attempts: payload as unknown as Json })) as unknown as SyncResponse;
}
