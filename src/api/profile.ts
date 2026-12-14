import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { Profile } from "@/api/types";
import { supabase } from "@/lib/supabase";

/**
 * The signed-in player's profile (RLS: own row only). null means the session's user has no profile,
 * e.g. a stale session after `supabase db reset`.
 */
export function useProfile(userId: string | null) {
  return useQuery({
    queryKey: queryKeys.profile(userId ?? "none"),
    enabled: userId !== null,
    queryFn: async (): Promise<Profile | null> =>
      unwrap(
        await supabase.from("profiles").select("id, display_name, start_level").eq("id", userId!).maybeSingle(),
      ),
  });
}

/** The player's puzzle rating (Glicko-2, RLS: own row only), rounded. null before onboarding. */
export function useRating(userId: string | null) {
  return useQuery({
    queryKey: queryKeys.rating(userId ?? "none"),
    enabled: userId !== null,
    queryFn: async (): Promise<number | null> => {
      const row = unwrap(await supabase.from("player_ratings").select("rating").eq("user_id", userId!).maybeSingle());
      return row ? Math.round(row.rating) : null;
    },
  });
}

/**
 * set_display_name: changes the player's name. Fails with RpcError code "display_name_taken" when another
 * player has it (case-insensitive), "display_name_empty" or "display_name_too_long".
 */
export function useSetDisplayName() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (displayName: string) =>
      unwrap(await supabase.rpc("set_display_name", { p_display_name: displayName })) as unknown as Profile,
    onSuccess: ({ id, display_name, start_level }) => {
      queryClient.setQueryData(queryKeys.profile(id), { id, display_name, start_level });
    },
  });
}
