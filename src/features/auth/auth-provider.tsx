import type { Session } from "@supabase/supabase-js";
import { useQueryClient } from "@tanstack/react-query";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { identifyUser } from "@/lib/analytics";
import { reportError, setErrorUser } from "@/lib/error-tracking";
import { largeSecureStore } from "@/lib/large-secure-store";
import { supabase } from "@/lib/supabase";

// Every player has a session: on first launch (and after any sign-out or account deletion) the app signs
// in anonymously. The guest can later link Apple/Google and keep the same user id and progress
// (specs/027, features/auth/account.ts).
export type AuthState =
  | { status: "initializing"; session: null }
  | { status: "signed-in"; session: Session }
  | { status: "error"; session: null };

type AuthContextValue = AuthState & {
  /** Retry the anonymous sign-in after an error. */
  retry: () => void;
  /**
   * Drop the session of a user that no longer exists (e.g. after `supabase db reset`); a new anonymous
   * user follows. Does nothing if the stored session already belongs to someone else.
   */
  resetSession: (userId: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Whether it worked; what went wrong goes to Sentry. */
async function signInAnonymously(): Promise<boolean> {
  const { error } = await supabase.auth.signInAnonymously();
  if (error) reportError(error, "sign_in_anonymously");
  return !error;
}

/**
 * The session Supabase keeps on the device, as stored. Offline (specs/030-offline-play) an expired access
 * token cannot be refreshed: Supabase then reports no session but leaves it in storage (it removes it
 * only when the server turns the refresh token down). Read here, it lets the player go on offline as
 * themselves, and the next refresh online brings a fresh token.
 */
async function storedSession(): Promise<Session | null> {
  try {
    const key = (supabase.auth as unknown as { storageKey: string }).storageKey;
    const text = await largeSecureStore.getItem(key);
    if (!text) return null;
    const session = JSON.parse(text) as Partial<Session> | null;
    return session?.user?.id && session.refresh_token ? (session as Session) : null;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>({ status: "initializing", session: null });
  /** The last signed-in user, to notice when another player takes over the device. */
  const lastUserId = useRef<string | null>(null);

  // One anonymous sign-in at a time: a failed token refresh (SIGNED_OUT) and resetSession can both ask.
  const signingIn = useRef(false);

  const startAnonymous = useCallback(() => {
    if (signingIn.current) return;
    signingIn.current = true;
    setState({ status: "initializing", session: null });
    void signInAnonymously().then((signedIn) => {
      signingIn.current = false;
      // Success arrives through onAuthStateChange (SIGNED_IN).
      if (!signedIn) setState({ status: "error", session: null });
    });
  }, []);

  /** No session at launch: the one on the device if the token only could not be refreshed, else a new guest. */
  const resumeOrStart = useCallback(async () => {
    const stored = await storedSession();
    if (!stored) {
      startAnonymous();
      return;
    }
    if (lastUserId.current && lastUserId.current !== stored.user.id) queryClient.clear();
    lastUserId.current = stored.user.id;
    setState({ status: "signed-in", session: stored });
  }, [queryClient, startAnonymous]);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        // Another player now (a switch, or the guest after a sign-out or deletion): nothing cached for the
        // last one (their map, rating, leaderboard row) may show. clear() is synchronous and calls no
        // Supabase, so it is safe inside this callback.
        if (lastUserId.current && lastUserId.current !== session.user.id) queryClient.clear();
        lastUserId.current = session.user.id;
        setState({ status: "signed-in", session });
        return;
      }
      if (event === "INITIAL_SESSION") {
        // Supabase calls inside this callback can deadlock the auth lock: defer.
        setTimeout(() => void resumeOrStart(), 0);
      } else if (event === "SIGNED_OUT") {
        setTimeout(startAnonymous, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [startAnonymous, resumeOrStart, queryClient]);

  // Analytics and error reports know the player by their user id only (specs/029). A guest who links
  // Apple/Google keeps the id: the same person, no longer a guest.
  const playerId = state.session?.user.id ?? null;
  const guest = state.session?.user.is_anonymous ?? false;
  useEffect(() => {
    identifyUser(playerId, { guest });
    setErrorUser(playerId);
  }, [playerId, guest]);

  const resetSession = useCallback(async (userId: string) => {
    const { data } = await supabase.auth.getSession();
    if (data.session?.user.id === userId) await supabase.auth.signOut({ scope: "local" });
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, retry: startAnonymous, resetSession }),
    [state, startAnonymous, resetSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
