import type { Session } from "@supabase/supabase-js";
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

import { supabase } from "@/lib/supabase";

// Every player has a session: on first launch (and after any sign-out) the app signs in anonymously.
// The anonymous user can later link Apple/Google (settings) and keep the same user id and progress.
export type AuthState =
  | { status: "initializing"; session: null; error: null }
  | { status: "signed-in"; session: Session; error: null }
  | { status: "error"; session: null; error: string };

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

async function signInAnonymously(): Promise<string | null> {
  const { error } = await supabase.auth.signInAnonymously();
  return error ? error.message : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "initializing", session: null, error: null });

  // One anonymous sign-in at a time: a failed token refresh (SIGNED_OUT) and resetSession can both ask.
  const signingIn = useRef(false);

  const startAnonymous = useCallback(() => {
    if (signingIn.current) return;
    signingIn.current = true;
    setState({ status: "initializing", session: null, error: null });
    void signInAnonymously().then((error) => {
      signingIn.current = false;
      // Success arrives through onAuthStateChange (SIGNED_IN).
      if (error) setState({ status: "error", session: null, error });
    });
  }, []);

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session) {
        setState({ status: "signed-in", session, error: null });
        return;
      }
      if (event === "INITIAL_SESSION" || event === "SIGNED_OUT") {
        // Supabase calls inside this callback can deadlock the auth lock: defer.
        setTimeout(startAnonymous, 0);
      }
    });
    return () => data.subscription.unsubscribe();
  }, [startAnonymous]);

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
