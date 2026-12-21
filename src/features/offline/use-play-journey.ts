import { useMemo } from "react";

import { useJourney } from "@/api/journey";
import { applyOfflineProgress } from "@/features/offline/optimistic-journey";
import { useOfflineState } from "@/features/offline/store";

/**
 * The journey as the player has it (specs/030-offline-play): the server's, with the offline solves that
 * wait for the sync on top. `pendingSync`: something waits (the brushes and the streak are not final).
 */
export function usePlayJourney() {
  const query = useJourney();
  const { pack, queue } = useOfflineState();
  const data = useMemo(() => (query.data ? applyOfflineProgress(query.data, pack, queue) : undefined), [query.data, pack, queue]);
  return { query, data, pendingSync: queue.length > 0 };
}
