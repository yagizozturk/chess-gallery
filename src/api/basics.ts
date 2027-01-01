import { useQuery } from "@tanstack/react-query";

import { unwrap } from "@/api/errors";
import { queryKeys } from "@/api/keys";
import type { Database } from "@/lib/database.types";
import { supabase } from "@/lib/supabase";

type BasicsStatus = Database["public"]["Enums"]["basics_status"];

/** What the server knows of a player's lessons (specs/038-learn-the-basics). */
export type BasicsRecord = {
  /** How they ended; null: not over, or never theirs. */
  outcome: BasicsStatus | null;
  newToChess: boolean;
};

/** "New to chess" starts here (complete_onboarding); every other beginner at 800. A real puzzle moves it off this number. */
export const NEW_TO_CHESS_RATING = 600;

/**
 * How the lessons ended for a beginner (RLS: own rows only). Not over: whether the player is new to chess,
 * which nothing says but the rating nobody else starts with.
 */
export function useBasicsRecord(userId: string | null) {
  return useQuery({
    queryKey: queryKeys.basics(userId ?? "none"),
    enabled: userId !== null,
    queryFn: async (): Promise<BasicsRecord> => {
      const row = unwrap(await supabase.from("player_basics").select("status").eq("user_id", userId!).maybeSingle());
      if (row) return { outcome: row.status, newToChess: true };
      const rating = unwrap(await supabase.from("player_ratings").select("rating").eq("user_id", userId!).maybeSingle());
      return { outcome: null, newToChess: rating?.rating === NEW_TO_CHESS_RATING };
    },
  });
}

/** record_basics: the lessons are finished or skipped. Answers with what is on record now (finished wins). */
export async function recordBasics(status: BasicsStatus): Promise<BasicsStatus> {
  return unwrap(await supabase.rpc("record_basics", { p_status: status })) as BasicsStatus;
}
