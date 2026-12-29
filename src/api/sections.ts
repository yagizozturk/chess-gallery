import { useMutation, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { GuessResult } from "@/api/types";
import { currentLanguage } from "@/i18n";
import { supabase } from "@/lib/supabase";

/** guess_painting: one free-text guess of the section's painting. */
export function useGuessPainting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationKey: ["guess_painting"],
    mutationFn: async (input: { sectionId: string; text: string }) =>
      unwrap(
        await supabase.rpc("guess_painting", {
          p_section_id: input.sectionId,
          p_text: input.text,
          p_locale: currentLanguage(),
        }),
      ) as unknown as GuessResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
      void queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll });
    },
  });
}
