import { useQuery } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import { msUntilUrlRefresh } from "@/api/signed-urls";
import type { Journey } from "@/api/types";
import { supabase } from "@/lib/supabase";

/** get_journey: every active section for the main map, with signed URLs of the opened tiles. */
export function useJourney() {
  return useQuery({
    queryKey: queryKeys.journey,
    queryFn: async () => unwrap(await supabase.rpc("get_journey")) as unknown as Journey,
    refetchInterval: (query) => msUntilUrlRefresh(query.state.data?.urls_expire_at),
  });
}
