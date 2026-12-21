import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AppState } from "react-native";

import { useToast } from "@/components/toast";
import { useAuth } from "@/features/auth/auth-provider";
import { offlineStore, useOfflineState } from "@/features/offline/store";
import { refreshPackIfNeeded, syncNow } from "@/features/offline/sync";
import { setErrorOffline } from "@/lib/error-tracking";
import { subscribeOnline, useOnline } from "@/lib/network";
import { supabase } from "@/lib/supabase";

/** Waits this long after a journey change before asking whether a new pack is needed. */
const PACK_CHECK_DELAY_MS = 3000;

/**
 * Offline play's background work (specs/030-offline-play), in the root layout once the player is in the
 * app: the store follows the signed-in player; the queue syncs when the connection comes back, when the
 * app comes to the foreground and when a solve is queued while online; a new pack comes when the journey
 * changes and one is needed; a step refused as played on another device is told once.
 */
export function OfflineSync({ active }: { active: boolean }) {
  const { t } = useTranslation();
  const toast = useToast();
  const auth = useAuth();
  const queryClient = useQueryClient();
  const online = useOnline();
  const { playedElsewhere, queue } = useOfflineState();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;

  // The store is the signed-in player's.
  useEffect(() => {
    offlineStore().setUser(userId);
  }, [userId]);

  useEffect(() => setErrorOffline(!online), [online]);

  // Sync: now, when the connection comes back, when the app comes to the foreground.
  useEffect(() => {
    if (!active || !userId) return;
    const run = () => {
      // An offline launch kept a stale session: a refresh first (getSession refreshes an expired token).
      void supabase.auth
        .getSession()
        .catch(() => undefined)
        .then(() => syncNow())
        .catch(() => undefined);
    };
    run();
    const offOnline = subscribeOnline((isOnline) => {
      if (isOnline) run();
    });
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") run();
    });
    return () => {
      offOnline();
      appState.remove();
    };
  }, [active, userId]);

  // A solve queued while online goes at once.
  useEffect(() => {
    if (active && online && queue.length > 0) void syncNow().catch(() => undefined);
  }, [active, online, queue.length]);

  // The journey moved (a solve online, a sync): perhaps a new pack.
  useEffect(() => {
    if (!active || !userId) return;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== "updated" || event.query.queryKey[0] !== "journey" || event.action.type !== "success") return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => void refreshPackIfNeeded(), PACK_CHECK_DELAY_MS);
    });
    return () => {
      unsubscribe();
      if (timer) clearTimeout(timer);
    };
  }, [active, userId, queryClient]);

  // "This step was played on another device", once.
  useEffect(() => {
    if (!active || playedElsewhere === 0) return;
    const count = offlineStore().takePlayedElsewhere();
    if (count > 0)
      toast.show({
        title: t("offline.playedElsewhere", { count }),
        tone: "info",
      });
  }, [active, playedElsewhere, toast, t]);

  return null;
}
