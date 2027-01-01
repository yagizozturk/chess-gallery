import { useMutation, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { OnboardingResult, StartLevel } from "@/api/types";
import { startFirstOpen } from "@/features/onboarding/first-open";
import { supabase } from "@/lib/supabase";

/** complete_onboarding: sets the start level (and display name) once and creates the rating. The first puzzle opens then. */
export function useCompleteOnboarding() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["complete_onboarding"],
    mutationFn: async (input: { startLevel: StartLevel; displayName?: string }) =>
      unwrap(
        await supabase.rpc("complete_onboarding", {
          p_start_level: input.startLevel,
          p_display_name: input.displayName,
        }),
      ) as unknown as OnboardingResult,
    onSuccess: (result) => {
      const { id, display_name, start_level } = result.profile;
      startFirstOpen();
      queryClient.setQueryData(queryKeys.profile(id), { id, display_name, start_level });
    },
  });
}
