"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, LoginResponse, Role, setAuthToken, setUnauthorizedHandler, User } from "./api";

const STORAGE_KEY = "nfc-pass.session";

interface Session {
  token: string;
  expires_at: string;
  user: User;
}

interface AuthValue {
  /** false until the stored session has been read and checked. */
  ready: boolean;
  user: User | null;
  /** true when the last session ended because the server rejected it. */
  expired: boolean;
  signIn: (login: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function readStored(): Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const s = JSON.parse(raw) as Session;
    return new Date(s.expires_at).getTime() > Date.now() ? s : null;
  } catch {
    return null;
  }
}

function store(s: Session | null) {
  try {
    if (s) localStorage.setItem(STORAGE_KEY, JSON.stringify(s));
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage unavailable: the session lasts until the tab closes
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);
  const [expired, setExpired] = useState(false);

  const end = useCallback((becauseExpired: boolean) => {
    setAuthToken(null);
    store(null);
    setSession(null);
    setExpired(becauseExpired);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => end(true));
    const stored = readStored();
    if (!stored) {
      setReady(true);
      return;
    }
    setAuthToken(stored.token);
    // Re-read the user: their role may have changed since they signed in.
    api<User>("/auth/me")
      .then((user) => {
        const fresh = { ...stored, user };
        store(fresh);
        setSession(fresh);
      })
      .catch(() => end(true))
      .finally(() => setReady(true));
    return () => setUnauthorizedHandler(null);
  }, [end]);

  const signIn = useCallback(async (login: string, password: string) => {
    const res = await api<LoginResponse>("/auth/login", { method: "POST", body: { login, password } });
    setAuthToken(res.token);
    store(res);
    setSession(res);
    setExpired(false);
  }, []);

  const signOut = useCallback(() => {
    // Revoke the session on the server too, so a copied token stops working.
    // Clear local state regardless of whether the request succeeds.
    api<void>("/auth/logout", { method: "POST" }).catch(() => {});
    end(false);
  }, [end]);

  const value = useMemo<AuthValue>(
    () => ({ ready, user: session?.user ?? null, expired, signIn, signOut }),
    [ready, session, expired, signIn, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}

/** Pages each role may open. The server enforces the same rules; this only shapes the UI. */
export const ROLE_PAGES: Record<Role, string[]> = {
  admin: ["/", "/people", "/cards", "/log", "/scanner"],
  guard: ["/log", "/scanner"],
  student: [],
};

export function homeFor(role: Role): string {
  return ROLE_PAGES[role][0] ?? "/login";
}
