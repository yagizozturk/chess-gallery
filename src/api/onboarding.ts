import { useMutation, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { OnboardingResult, StartLevel } from "@/api/types";
import { basicsStore } from "@/features/basics/store";
import { startFirstOpen } from "@/features/onboarding/first-open";
import { supabase } from "@/lib/supabase";

/**
 * complete_onboarding: sets the start level (and display name) once and creates the rating. The first puzzle
 * opens then; for a player new to chess the first lesson (specs/038-learn-the-basics).
 */
export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["complete_onboarding"],
    mutationFn: async (input: { startLevel: StartLevel; displayName?: string; newToChess?: boolean }) =>
      unwrap(
        await supabase.rpc("complete_onboarding", {
          p_start_level: input.startLevel,
          p_display_name: input.displayName,
          ...(input.newToChess ? { p_new_to_chess: true } : {}),
        }),
      ) as unknown as OnboardingResult,
    onSuccess: (result, { newToChess }) => {
      const { id, display_name, start_level } = result.profile;
      if (newToChess) basicsStore().choose(id);
      startFirstOpen(newToChess ? "lesson" : "puzzle");
      queryClient.setQueryData(queryKeys.profile(id), { id, display_name, start_level });
    },
  });
}
