import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { ChapterPreview, PuzzleAssignment, SaveAttemptInput, SaveAttemptResult } from "@/api/types";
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
    mutationKey: ["start_puzzle_attempt"],
    mutationFn: async (chapterId: string) =>
      single(unwrap(await supabase.rpc("start_puzzle_attempt", { p_chapter_id: chapterId })) as PuzzleAssignment[] | null),
    retry: 1,
  });
}

/**
 * get_chapter_preview: the main theme of the step's puzzle (and its rating, not shown), for the popup on the map.
 * It assigns the puzzle (Start then plays the same one) but does not start the clock, and calling it
 * again returns the same puzzle, so it can be a query. Fetched once per step: never refetched in the
 * background.
 */
export function useChapterPreview(chapterId: string | null) {
  return useQuery({
    queryKey: queryKeys.chapterPreview(chapterId ?? ""),
    queryFn: async () => {
      const rows = unwrap(await supabase.rpc("get_chapter_preview", { p_chapter_id: chapterId! })) as ChapterPreview[] | null;
      const row = rows?.[0];
      if (!row) throw new Error("No puzzle returned");
      return row;
    },
    enabled: !!chapterId,
    staleTime: Infinity,
    refetchOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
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

/** record_wrong_move: as recordPuzzleMove, for a wrong one: the server remembers it even if the app closes (specs/035). */
export async function recordWrongMove(attemptId: string): Promise<void> {
  unwrap(await supabase.rpc("record_wrong_move", { p_attempt_id: attemptId }));
}

/** record_hint: a hint was taken; `hintsTaken` counts the puzzle's hints so far. Remembered like a wrong move. */
export async function recordHint(attemptId: string, hintsTaken: number): Promise<void> {
  unwrap(await supabase.rpc("record_hint", { p_attempt_id: attemptId, p_hints_taken: hintsTaken }));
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
          // This app knows the title bar (specs/035); without this the server plays by version 1.0's rules.
          p_brush_rules: true,
        }),
      ) as unknown as SaveAttemptResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.ratingAll });
    },
  });
}
