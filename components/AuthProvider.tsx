"use client";
// Auth state + magic-link sign-in + progress sync on login.
//
// Wiring: wrap the app in <AuthProvider> in app/layout.tsx (inside <body>,
// around header/main/footer). Until then, app/account/page.tsx mounts its
// own provider when none is present, so the account page works either way.
// In guest mode (no Supabase env vars) this renders children untouched and
// user stays null — the app keeps working from localStorage.
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { getSupabase, supabaseConfigured } from "@/lib/supabase";
import { syncNow, type SyncResult } from "@/lib/sync";

export interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  /** False when Supabase env vars are missing (guest/localStorage mode). */
  configured: boolean;
  syncing: boolean;
  lastSync: SyncResult | null;
  /** Sends a passwordless sign-in link to the email address. */
  signInWithOtp: (email: string) => Promise<{ error: string | null }>;
  signOut: () => Promise<void>;
  /** Manual pull-merge-push; also runs automatically once per login. */
  syncNow: () => Promise<SyncResult>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/** Null when no <AuthProvider> ancestor exists. */
export function useAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(supabaseConfigured);
  const [syncing, setSyncing] = useState(false);
  const [lastSync, setLastSync] = useState<SyncResult | null>(null);
  const syncedForRef = useRef<string | null>(null);

  const runSync = useCallback(async (userId: string): Promise<SyncResult> => {
    setSyncing(true);
    try {
      const result = await syncNow(userId);
      setLastSync(result);
      return result;
    } finally {
      setSyncing(false);
    }
  }, []);

  useEffect(() => {
    const supabase = getSupabase();
    if (!supabase) {
      setLoading(false);
      return;
    }
    let active = true;
    const applySession = (next: Session | null) => {
      if (!active) return;
      setSession(next);
      setUser(next?.user ?? null);
      setLoading(false);
      const uid = next?.user?.id;
      if (uid && syncedForRef.current !== uid) {
        syncedForRef.current = uid;
        void runSync(uid);
      }
      if (!uid) syncedForRef.current = null;
    };
    supabase.auth
      .getSession()
      .then(({ data }) => applySession(data.session))
      .catch(() => active && setLoading(false));
    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      applySession(next);
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [runSync]);

  const signInWithOtp = useCallback(async (email: string) => {
    const supabase = getSupabase();
    if (!supabase) return { error: "Supabase configured নয় — guest mode চলছে।" };
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo:
          typeof window !== "undefined" ? `${window.location.origin}/account` : undefined,
      },
    });
    return { error: error ? error.message : null };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabase();
    if (supabase) await supabase.auth.signOut();
    syncedForRef.current = null;
    setUser(null);
    setSession(null);
    setLastSync(null);
  }, []);

  const manualSync = useCallback(async (): Promise<SyncResult> => {
    if (!user) {
      return supabaseConfigured
        ? { ok: false, skipped: true, reason: "not-signed-in" }
        : { ok: false, skipped: true, reason: "not-configured" };
    }
    return runSync(user.id);
  }, [user, runSync]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        configured: supabaseConfigured,
        syncing,
        lastSync,
        signInWithOtp,
        signOut,
        syncNow: manualSync,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export default AuthProvider;
