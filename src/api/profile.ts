import { useQuery } from "@tanstack/react-query";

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
