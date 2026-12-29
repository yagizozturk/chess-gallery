import { useEffect } from "react";

import { useProfile } from "@/api/profile";
import { useAuth } from "@/features/auth/auth-provider";
import { useOnline } from "@/lib/network";

// The single source of the root layout's Stack.Protected guards:
//   no session yet / profile loading / any error → loading (the loading screen shows errors)
//   profile.start_level null → onboarding (complete_onboarding not called yet)
//   otherwise → app ((tabs))
// `offline`: still loading with no connection (nothing kept on the device yet, or no session): the first
// launch needs the internet (specs/030-offline-play). A profile kept from before opens the app offline.
export type AppRouteState = "loading" | "onboarding" | "app";

export function useAppRouteState(): { state: AppRouteState; failed: boolean; offline: boolean; retry: () => void } {
  const auth = useAuth();
  const online = useOnline();
  const userId = auth.status === "signed-in" ? auth.session.user.id : null;
  const profile = useProfile(userId);

  // A stored session whose user is gone (the local DB was reset): start over as a new anonymous user.
  const orphanSession = userId !== null && profile.isSuccess && profile.data === null;
  const { resetSession } = auth;
  useEffect(() => {
    if (orphanSession && userId) void resetSession(userId);
  }, [orphanSession, userId, resetSession]);

  const offline = !online;
  if (auth.status === "error") return { state: "loading", failed: true, offline, retry: auth.retry };
  if (profile.isError) return { state: "loading", failed: true, offline, retry: () => void profile.refetch() };
  if (!profile.data) return { state: "loading", failed: false, offline, retry: auth.retry };
  // Onboarding saves to the server: offline it waits on the loading screen.
  if (profile.data.start_level === null && offline) return { state: "loading", failed: false, offline, retry: auth.retry };
  return { state: profile.data.start_level === null ? "onboarding" : "app", failed: false, offline: false, retry: auth.retry };
}
