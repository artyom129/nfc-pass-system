"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, Role, SessionInfo, setCsrfToken, setUnauthorizedHandler, User } from "./api";

// Only a "someone was signed in here" marker, so we can say "session ended" after a reload.
// No token or personal data is kept in storage: the session is an HttpOnly cookie.
const MARKER_KEY = "nfc-pass.signed-in";
const LEGACY_KEY = "nfc-pass.session"; // v0.2 kept the bearer token here

interface AuthValue {
  /** false until the server has said whether we are signed in. */
  ready: boolean;
  user: User | null;
  /** true when the last session ended because the server rejected it. */
  expired: boolean;
  signIn: (login: string, password: string) => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthValue | null>(null);

function marker(on: boolean | null): boolean {
  try {
    if (on === true) localStorage.setItem(MARKER_KEY, "1");
    else if (on === false) localStorage.removeItem(MARKER_KEY);
    return localStorage.getItem(MARKER_KEY) === "1";
  } catch {
    return false;
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [expired, setExpired] = useState(false);

  const start = useCallback((s: SessionInfo) => {
    setCsrfToken(s.csrf_token);
    setUser(s.user);
    setExpired(false);
    marker(true);
  }, []);

  const end = useCallback((becauseExpired: boolean) => {
    setCsrfToken(null);
    setUser(null);
    setExpired(becauseExpired);
    marker(false);
  }, []);

  useEffect(() => {
    try {
      localStorage.removeItem(LEGACY_KEY);
    } catch {
      // storage unavailable
    }
    setUnauthorizedHandler(() => end(true));
    const hadSession = marker(null);
    // Ask the server: the cookie may still be valid, and the role may have changed.
    api<SessionInfo>("/auth/session")
      .then(start)
      .catch(() => end(hadSession))
      .finally(() => setReady(true));
    return () => setUnauthorizedHandler(null);
  }, [start, end]);

  const signIn = useCallback(
    async (login: string, password: string) => {
      start(await api<SessionInfo>("/auth/login", { method: "POST", body: { login, password } }));
    },
    [start],
  );

  const signOut = useCallback(() => {
    // Revokes every session on the server and clears the cookie; local state ends regardless.
    api<void>("/auth/logout", { method: "POST" })
      .catch(() => {})
      .finally(() => end(false));
  }, [end]);

  const value = useMemo<AuthValue>(
    () => ({ ready, user, expired, signIn, signOut }),
    [ready, user, expired, signIn, signOut],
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
