import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import { msUntilUrlRefresh } from "@/api/signed-urls";
import type { GuessResult, SectionState } from "@/api/types";
import { currentLanguage } from "@/i18n";
import { supabase } from "@/lib/supabase";

/** get_section_state: tiles (signed URLs), guess state, steps and, once revealed, the painting. */
export function useSectionState(sectionId: string | null) {
  const locale = currentLanguage();
  return useQuery({
    queryKey: queryKeys.sectionState(sectionId ?? "none", locale),
    enabled: sectionId !== null,
    staleTime: 0, // always fresh when a section map opens
    refetchInterval: (query) => msUntilUrlRefresh(query.state.data?.urls_expire_at),
    queryFn: async () =>
      unwrap(
        await supabase.rpc("get_section_state", { p_section_id: sectionId!, p_locale: locale }),
      ) as unknown as SectionState,
  });
}

/** guess_painting: one free-text guess of the section's painting. */
export function useGuessPainting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { sectionId: string; text: string }) =>
      unwrap(
        await supabase.rpc("guess_painting", {
          p_section_id: input.sectionId,
          p_text: input.text,
          p_locale: currentLanguage(),
        }),
      ) as unknown as GuessResult,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.sectionStates });
      void queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll });
    },
  });
}
