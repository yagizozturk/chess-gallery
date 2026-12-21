import { useQuery } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import { msUntilUrlRefresh } from "@/api/signed-urls";
import type { Journey } from "@/api/types";
import { currentLanguage, type Language } from "@/i18n";
import { supabase } from "@/lib/supabase";

/**
 * get_journey: every active section for the map: steps, guess state, signed URLs of the opened tiles.
 * Names in the UI language.
 */
export function useJourney() {
  return useQuery({
    ...journeyQuery(currentLanguage()),
    refetchInterval: (query) => msUntilUrlRefresh(query.state.data?.urls_expire_at),
  });
}

/** The journey query outside React (the offline sync fetches it before a new pack). */
export function journeyQuery(locale: Language) {
  return {
    queryKey: queryKeys.journey(locale),
    queryFn: async () => unwrap(await supabase.rpc("get_journey", { p_locale: locale })) as unknown as Journey,
  };
}
