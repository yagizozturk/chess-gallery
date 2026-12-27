import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { BonusAnswer, BonusAnswerInput, BonusInfo, BonusStart } from "@/api/types";
import { currentLanguage } from "@/i18n";
import { supabase } from "@/lib/supabase";

/** get_bonus: what a bonus is and what it is worth. Its game is null while it is a wheel not spun yet. */
export function useBonus(placementId: string) {
  return useQuery({
    queryKey: queryKeys.bonus(placementId),
    queryFn: async () =>
      unwrap(await supabase.rpc("get_bonus", { p_placement_id: placementId, p_locale: currentLanguage() })) as unknown as BonusInfo,
    // Asked anew on every visit: a wheel left mid-spin must not come back unspun.
    staleTime: 0,
    gcTime: 0,
  });
}

/** spin_bonus_wheel: the server draws the game, once per player (again: the same game, so a retry is safe). */
export function useSpinWheel(placementId: string) {
  return useMutation({
    mutationFn: async () =>
      unwrap(await supabase.rpc("spin_bonus_wheel", { p_placement_id: placementId, p_locale: currentLanguage() })) as unknown as BonusInfo,
    retry: 1,
  });
}

/** start_bonus_game: a new try, its clock running. */
export function useStartBonus(placementId: string) {
  return useMutation({
    mutationFn: async () => unwrap(await supabase.rpc("start_bonus_game", { p_placement_id: placementId })) as unknown as BonusStart,
  });
}

/** submit_bonus_answer: the server judges it and pays the first win. The same answer sent twice pays once. */
export function useSubmitBonusAnswer(attemptId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: BonusAnswerInput) =>
      unwrap(
        await supabase.rpc("submit_bonus_answer", {
          p_attempt_id: attemptId,
          ...("squares" in input
            ? { p_squares: input.squares }
            : { p_correct_move_count: input.correctMoveCount, p_wrong_move_count: input.wrongMoveCount, p_hint_count: input.hintCount }),
        }),
      ) as unknown as BonusAnswer,
    retry: 1,
    onSuccess: (answer) => {
      if (!answer.reward) return;
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.bonusAll });
    },
  });
}
