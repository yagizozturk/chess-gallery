import { useEffect } from "react";

import { useProfile } from "@/api/profile";
import { useAuth } from "@/features/auth/auth-provider";

// The single source of the root layout's Stack.Protected guards:
//   no session yet / profile loading / any error → loading (the loading screen shows errors)
//   profile.start_level null → onboarding (complete_onboarding not called yet)
//   otherwise → app ((tabs))
export type AppRouteState = "loading" | "onboarding" | "app";

export function useAppRouteState(): { state: AppRouteState; error: string | null; retry: () => void } {
  const auth = useAuth();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;
  const profile = useProfile(userId);

  // A stored session whose user is gone (the local DB was reset): start over as a new anonymous user.
  const orphanSession = userId !== null && profile.isSuccess && profile.data === null;
  const { resetSession } = auth;
  useEffect(() => {
    if (orphanSession && userId) void resetSession(userId);
  }, [orphanSession, userId, resetSession]);

  if (auth.status === "error") return { state: "loading", error: auth.error, retry: auth.retry };
  if (profile.isError) return { state: "loading", error: profile.error.message, retry: () => void profile.refetch() };
  if (!profile.data) return { state: "loading", error: null, retry: auth.retry };
  return { state: profile.data.start_level === null ? "onboarding" : "app", error: null, retry: auth.retry };
}
