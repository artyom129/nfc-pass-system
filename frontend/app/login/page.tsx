"use client";

import { FormEvent, useState } from "react";
import { Brand, LanguageSwitch } from "@/components/AppShell";
import { PassScene } from "@/components/PassScene";
import { IconX } from "@/components/icons";
import { errorText } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useI18n } from "@/lib/i18n";

// Accounts created by `python -m app.seed`. Shown so reviewers can try the demo.
const DEMO = [
  { login: "admin", password: "admin12345", role: "admin" },
  { login: "guard", password: "guard12345", role: "guard" },
] as const;

export default function LoginPage() {
  const { t } = useI18n();
  const { signIn, expired } = useAuth();
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await signIn(login.trim(), password);
      // AppShell sends the user to their home page once the session is set.
    } catch (err) {
      setError(errorText(err, t, { 401: t.auth.wrong }));
      setBusy(false);
    }
  }

  return (
    <div className="login">
      <div className="login-main">
        <div className="login-top">
          <Brand />
          <LanguageSwitch />
        </div>
  
        <div className="login-card">
          <h1>{t.auth.title}</h1>
          <p className="muted">{t.auth.subtitle}</p>
  
          {expired && !error && <p className="flash err">{t.auth.expired}</p>}
  
          <form onSubmit={onSubmit} className="login-form">
            <label className="field">
              <span>{t.auth.login}</span>
              <input
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                required
                autoFocus
              />
            </label>
            <label className="field">
              <span>{t.auth.password}</span>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            {error && (
              <p className="flash err" role="alert">
                <IconX size={16} />
                {error}
              </p>
            )}
            <button type="submit" className="btn primary wide" disabled={busy || !login.trim() || !password}>
              {busy ? t.auth.signingIn : t.auth.submit}
            </button>
          </form>
  
          <div className="demo">
            <span className="demo-title">{t.auth.demoTitle}</span>
            {DEMO.map((d) => (
              <button
                key={d.login}
                type="button"
                className="demo-row"
                onClick={() => {
                  setLogin(d.login);
                  setPassword(d.password);
                  setError(null);
                }}
              >
                <span className={`pill role-${d.role}`}>{t.roles[d.role]}</span>
                <span className="mono">
                  {d.login} / {d.password}
                </span>
                <span className="demo-use">{t.auth.demoUse}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
      <PassScene />
    </div>
  );
}
