import { useQuery } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { Leaderboard, LeaderboardPeriod } from "@/api/types";
import { supabase } from "@/lib/supabase";

/** get_leaderboard: the top of the weekly or all-time coin board and the player's own row. */
export function useLeaderboard(period: LeaderboardPeriod) {
  return useQuery({
    queryKey: queryKeys.leaderboard(period),
    queryFn: async () => unwrap(await supabase.rpc("get_leaderboard", { p_period: period })) as unknown as Leaderboard,
    // Refetched when the tab opens (app/(tabs)/leaderboard.tsx) if older than this.
    staleTime: 30_000,
  });
}
