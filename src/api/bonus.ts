import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type {
  BlunderVerdict,
  BonusInfo,
  BonusStart,
  BonusVerdict,
  FamousGameState,
  FamousMoveVerdict,
  OpeningVerdict,
} from "@/api/types";
import { supabase } from "@/lib/supabase";

// The bonus games' RPCs (specs/036-bonus-games). Each may be sent twice: the answer is the same and a win
// pays once, so a request that got lost is simply sent again.

/** get_bonus: the wheel's game and what it is worth. */
export function useBonus(wheelId: string) {
  return useQuery({
    queryKey: queryKeys.bonus(wheelId),
    queryFn: async () => unwrap(await supabase.rpc("get_bonus", { p_wheel_id: wheelId })) as unknown as BonusInfo,
    // Asked anew on every visit: a win or a loss changes it.
    staleTime: 0,
    gcTime: 0,
  });
}

/** spin_bonus_wheel: the server draws the game, once per player. */
export function useSpinWheel(wheelId: string) {
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc("spin_bonus_wheel", { p_wheel_id: wheelId })) as unknown as BonusInfo,
    retry: 1,
  });
}

/** start_bonus_game: the attempt left open, or a new one. */
export function useStartBonus(wheelId: string) {
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc("start_bonus_game", { p_wheel_id: wheelId })) as unknown as BonusStart,
  });
}

/** A mutation that answers a game: once it pays, the map and the leaderboard are asked again. */
function useAnswer<Input, Verdict extends BonusVerdict>(send: (input: Input) => Promise<Verdict>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    retry: 1,
    onSuccess: (verdict) => {
      if (verdict.reward) refreshAfterReward(queryClient);
    },
  });
}

function refreshAfterReward(queryClient: QueryClient): void {
  void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
  void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll });
}

/** submit_check_bombs: every square tapped, once the game is over. */
export function useSubmitCheckBombs(attemptId: string) {
  return useAnswer(
    async (squares: string[]) =>
      unwrap(await supabase.rpc("submit_check_bombs", { p_attempt_id: attemptId, p_squares: squares })) as unknown as BonusVerdict,
  );
}

/** submit_blunder_guess: one guess. */
export function useSubmitBlunderGuess(attemptId: string) {
  return useAnswer(
    async (square: string) =>
      unwrap(await supabase.rpc("submit_blunder_guess", { p_attempt_id: attemptId, p_square: square })) as unknown as BlunderVerdict,
  );
}

/** submit_famous_move: the player's move with `ply` moves on the board before it. */
export function useSubmitFamousMove(attemptId: string) {
  return useAnswer(
    async ({ ply, move }: { ply: number; move: string }) =>
      unwrap(await supabase.rpc("submit_famous_move", { p_attempt_id: attemptId, p_ply: ply, p_move: move })) as unknown as FamousMoveVerdict,
  );
}

/** take_famous_hint: 1 shows the piece, 2 its square too. */
export function useTakeFamousHint(attemptId: string) {
  return useMutation({
    mutationFn: async (level: number) =>
      unwrap(await supabase.rpc("take_famous_hint", { p_attempt_id: attemptId, p_level: level })) as unknown as FamousGameState,
    retry: 1,
  });
}

/** submit_opening_test: every move tried, in order, and which of the player's moves had a hint (1: the first). */
export function useSubmitOpeningTest(attemptId: string) {
  return useAnswer(
    async ({ moves, hinted }: { moves: string[]; hinted: number[] }) =>
      unwrap(await supabase.rpc("submit_opening_test", { p_attempt_id: attemptId, p_moves: moves, p_hinted: hinted })) as unknown as OpeningVerdict,
  );
}
