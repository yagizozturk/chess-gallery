import { useMemo } from "react";

import { useBasicsRecord } from "@/api/basics";
import { useProfile } from "@/api/profile";
import { useAuth } from "@/features/auth/auth-provider";
import { type BasicsState, resolveBasics } from "@/features/basics/basics-state";
import { useBasicsProgress } from "@/features/basics/store";

/** The signed-in player's id; null before there is one. */
export function useUserId(): string | null {
  const auth = useAuth();
  return auth.status === "signed-in" ? auth.session.user.id : null;
}

/**
 * What the lessons have already given the player: a first piece, and, finished, a first painting. The first
 * real puzzle does not promise or celebrate it again (specs/037-first-open).
 */
export function useBasicsGiven(): { piece: boolean; painting: boolean } {
  const painting = useBasics().kind === "finished";
  const done = useBasicsProgress(useUserId())?.done.length ?? 0;
  return { piece: painting || done > 0, painting };
}

/** "Learn the Basics" for the signed-in player. Only a beginner's phone ever asks the server. */
export function useBasics(): BasicsState {
  const userId = useUserId();
  const beginner = useProfile(userId).data?.start_level === "beginner";
  const progress = useBasicsProgress(userId);
  const record = useBasicsRecord(beginner && progress?.outcome !== "finished" ? userId : null);
  const { data: server, isLoading: asking } = record;
  return useMemo(() => resolveBasics({ progress, beginner, server, asking }), [progress, beginner, server, asking]);
}
