import { journeyQuery } from "@/api/journey";
import { queryKeys } from "@/api/keys";
import type { Journey } from "@/api/types";
import { SYNC_BATCH, syncOfflineAttempts } from "@/api/offline";
import { currentChapterId } from "@/features/map/map-rows";
import { downloadPack } from "@/features/offline/pack-download";
import { shouldRefreshPack } from "@/features/offline/pack-rules";
import { offlineStore } from "@/features/offline/store";
import { applySyncResponse } from "@/features/offline/sync-results";
import type { SyncResponse } from "@/features/offline/types";
import { placeAt } from "@/features/titles/title-rules";
import { currentLanguage } from "@/i18n";
import { track } from "@/lib/analytics";
import { flushErrors, reportProblem } from "@/lib/error-tracking";
import { isOnline } from "@/lib/network";
import { queryClient } from "@/lib/query-client";

// The sync (specs/030-offline-play): the queue goes to sync_offline_attempts in order, a batch at a time,
// until it is empty or the server takes no more; then the journey is fetched again (the map moves from
// the optimistic state to the server's), and a new pack comes if one is needed. One at a time: a call
// while one runs waits for it.

/** Calls in one sync at most (a batch each); deferred attempts go in the next one. */
const MAX_ROUNDS = 10;

let syncing: Promise<void> | null = null;
let packing: Promise<void> | null = null;

/** Sends the queue now (online, with a player). Resolves when it is done or given up. */
export function syncNow(): Promise<void> {
  syncing ??= runSync().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function runSync(): Promise<void> {
  const store = offlineStore();
  if (!store.get().userId || !isOnline()) return;
  let sent = false;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    const batch = store.get().queue.slice(0, SYNC_BATCH);
    if (batch.length === 0) break;
    const response = await syncOfflineAttempts(batch);
    sent = true;
    const applied = applySyncResponse(batch, response);
    store.remove(applied.done);
    store.addPlayedElsewhere(applied.playedElsewhere);
    trackLosses(response);
    for (const invalid of applied.invalid) reportProblem("offline attempt refused as invalid", invalid);
    if (applied.done.length === 0) break;
  }

  if (sent) {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.journeyAll }),
      queryClient.invalidateQueries({ queryKey: queryKeys.leaderboardAll }),
      queryClient.invalidateQueries({ queryKey: queryKeys.ratingAll }),
    ]);
    flushErrors();
  }
  await refreshPackIfNeeded();
}

/** The brushes the queue's puzzles took, known only now (specs/035-title-bar). */
function trackLosses(response: SyncResponse) {
  const rules = queryClient.getQueryData<Journey>(queryKeys.journey(currentLanguage()))?.brush_rules;
  for (const item of response.results) {
    if (item.outcome !== "accepted" || !item.result.coins.lost) continue;
    const level = rules && item.result.balance ? placeAt(item.result.balance.after, rules).level : 0;
    track("brush_lost", { amount: item.result.coins.lost, level });
  }
}

/**
 * A new pack when one is needed (pack-rules.ts), only online with nothing waiting to sync (the server
 * must know every solve first, or the pack would start at a step already played).
 */
export function refreshPackIfNeeded(): Promise<void> {
  packing ??= (async () => {
    const store = offlineStore();
    if (!store.get().userId || !isOnline() || store.get().queue.length > 0) return;
    const journey = await queryClient.fetchQuery(journeyQuery(currentLanguage()));
    const { pack } = store.get();
    if (!shouldRefreshPack(pack, journey, currentChapterId(journey))) return;
    const userId = store.get().userId;
    const fresh = await downloadPack(journey);
    // The player may have changed (sign-out) or played offline meanwhile: keep it only if nothing moved.
    if (store.get().userId === userId && store.get().queue.length === 0) store.setPack(fresh);
  })()
    .catch(() => undefined)
    .finally(() => {
      packing = null;
    });
  return packing;
}
