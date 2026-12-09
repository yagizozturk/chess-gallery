import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { PuzzleAssignment, SaveAttemptInput, SaveAttemptResult } from "@/api/types";
import { supabase } from "@/lib/supabase";

function single(rows: PuzzleAssignment[] | null): PuzzleAssignment {
  const row = rows?.[0];
  if (!row) throw new Error("No puzzle returned");
  return row;
}

/** next_puzzle_for_chapter: the chapter's assigned puzzle (assigns one if needed; does not start the clock). */
export function useNextPuzzle(chapterId: string | null) {
  return useQuery({
    queryKey: queryKeys.nextPuzzle(chapterId ?? "none"),
    enabled: chapterId !== null,
    staleTime: Infinity,
    queryFn: async () => single(unwrap(await supabase.rpc("next_puzzle_for_chapter", { p_chapter_id: chapterId! }))),
  });
}

/** start_puzzle_attempt: starts the server clock (once) when the puzzle is shown. */
export function useStartPuzzleAttempt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (chapterId: string) =>
      single(unwrap(await supabase.rpc("start_puzzle_attempt", { p_chapter_id: chapterId }))),
    onSuccess: (assignment, chapterId) => queryClient.setQueryData(queryKeys.nextPuzzle(chapterId), assignment),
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
      // A finished attempt: the next visit to the chapter gets a new one.
      queryClient.removeQueries({ queryKey: ["next-puzzle"] });
      void queryClient.invalidateQueries({ queryKey: queryKeys.sectionStates });
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
    },
  });
}
