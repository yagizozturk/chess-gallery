import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { AppState } from "react-native";

import { type BasicsRecord, recordBasics } from "@/api/basics";
import { queryKeys } from "@/api/keys";
import { basicsStore, useBasicsProgress } from "@/features/basics/store";
import { useUserId } from "@/features/basics/use-basics";
import { reportError } from "@/lib/error-tracking";
import { isOnline, subscribeOnline } from "@/lib/network";
import { supabase } from "@/lib/supabase";

/**
 * Tells the server how the lessons ended (specs/038-learn-the-basics), in the root layout: at once, or when
 * the connection comes back, the app comes to the foreground or is opened again, until the server has it.
 */
export function BasicsSync({ active }: { active: boolean }) {
  const userId = useUserId();
  const queryClient = useQueryClient();
  const progress = useBasicsProgress(userId);
  const outcome = active && progress && !progress.sent ? progress.outcome : null;

  useEffect(() => {
    if (!userId || !outcome) return;
    let sending = false;
    const send = async () => {
      if (sending || !isOnline()) return;
      sending = true;
      try {
        // An offline launch kept a stale session: getSession refreshes it. Never for another player.
        const { data } = await supabase.auth.getSession();
        if (data.session?.user.id !== userId) return;
        const known = await recordBasics(outcome);
        queryClient.setQueryData<BasicsRecord>(queryKeys.basics(userId), { outcome: known, newToChess: true });
        basicsStore().markSent(userId, outcome);
      } catch (error) {
        if (isOnline()) reportError(error, "record_basics");
      } finally {
        sending = false;
      }
    };
    void send();
    const offOnline = subscribeOnline((online) => {
      if (online) void send();
    });
    const appState = AppState.addEventListener("change", (state) => {
      if (state === "active") void send();
    });
    return () => {
      offOnline();
      appState.remove();
    };
  }, [userId, outcome, queryClient]);

  return null;
}
