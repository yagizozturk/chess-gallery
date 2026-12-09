import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { GuessResult, SectionState } from "@/api/types";
import { supabase } from "@/lib/supabase";

// Signed tile URLs live 60 minutes; refetch well before they expire.
const SECTION_STATE_STALE_MS = 30 * 60 * 1000;

/** get_section_state: tiles (signed URLs), guess state and, once revealed, the painting. */
export function useSectionState(sectionId: string | null) {
  return useQuery({
    queryKey: queryKeys.sectionState(sectionId ?? "none"),
    enabled: sectionId !== null,
    staleTime: SECTION_STATE_STALE_MS,
    refetchInterval: SECTION_STATE_STALE_MS,
    queryFn: async () =>
      unwrap(await supabase.rpc("get_section_state", { p_section_id: sectionId! })) as unknown as SectionState,
  });
}

/** guess_painting: one free-text guess of the section's painting. */
export function useGuessPainting() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { sectionId: string; text: string }) =>
      unwrap(
        await supabase.rpc("guess_painting", { p_section_id: input.sectionId, p_text: input.text }),
      ) as unknown as GuessResult,
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: queryKeys.sectionStates }),
  });
}
