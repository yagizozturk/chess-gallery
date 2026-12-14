import { useMutation, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { PuzzleAssignment, SaveAttemptInput, SaveAttemptResult } from "@/api/types";
import { supabase } from "@/lib/supabase";

function single(rows: PuzzleAssignment[] | null): PuzzleAssignment {
  const row = rows?.[0];
  if (!row) throw new Error("No puzzle returned");
  return row;
}

/**
 * start_puzzle_attempt: assigns the chapter's puzzle and starts the server clock (once: calling it again
 * returns the same attempt, so a retry is safe).
 * It can open an attempt, so it is a mutation, called once per visit. Never wrap an assigning RPC in a
 * query: any refetch would open an attempt nobody asked for.
 */
export function useStartPuzzleAttempt() {
  return useMutation({
    mutationFn: async (chapterId: string) =>
      single(unwrap(await supabase.rpc("start_puzzle_attempt", { p_chapter_id: chapterId }))),
    retry: 1,
  });
}

/**
 * record_puzzle_move: reports a player move, which keeps the attempt alive (it expires after 10 minutes
 * without one). Throws RpcError "attempt_expired" when it already has.
 */
export async function recordPuzzleMove(attemptId: string): Promise<void> {
  unwrap(await supabase.rpc("record_puzzle_move", { p_attempt_id: attemptId }));
}

/** save_puzzle_attempt: finishes the attempt; rating, coins and tiles are computed on the server. */
export function useSavePuzzleAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: SaveAttemptInput) =>
      unwrap(
        await supabase.rpc("save_puzzle_attempt", {
          p_attempt_id: input.attemptId,
          p_status: input.status,
          p_client_duration_ms: Math.round(input.clientDurationMs),
          p_correct_move_count: input.correctMoveCount,
          p_wrong_move_count: input.wrongMoveCount,
          p_hint_count: input.hintCount,
          p_max_correct_streak: input.maxCorrectStreak,
        }),
      ) as unknown as SaveAttemptResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ratingAll });
    },
  });
}
