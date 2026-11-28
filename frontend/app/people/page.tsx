"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Empty, FlashLine, PageHeader, errorText, useFlash } from "@/components/ui";
import { IconPeople, IconPlus, IconSearch } from "@/components/icons";
import { api, Card, Role, User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const ROLES: Role[] = ["student", "guard", "admin"];

export default function PeoplePage() {
  const { t, fmt } = useI18n();
  const [users, setUsers] = useState<User[] | null>(null);
  const [cards, setCards] = useState<Card[]>([]);
  const [query, setQuery] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<Role>("student");
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [flash, setFlash] = useFlash();
  const staff = role !== "student";
  const canSubmit = name.trim() && (!staff || (login.trim().length >= 3 && password.length >= 8));
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      const [u, c] = await Promise.all([
        api<User[]>("/users"),
        api<Card[]>("/cards"),
      ]);
      setUsers(u);
      setCards(c);
    } catch (e) {
      setFlash({ kind: "err", text: errorText(e, t) });
    }
  }, [t, setFlash]);

  useEffect(() => {
    void load();
  }, [load]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await api<User>("/users", {
        method: "POST",
        body: { name: name.trim(), role, ...(staff ? { login: login.trim(), password } : {}) },
      });
      setName("");
      setLogin("");
      setPassword("");
      await load();
      setFlash({ kind: "ok", text: t.people.added });
    } catch (err) {
      setFlash({ kind: "err", text: errorText(err, t, { 409: t.people.loginTaken }) });
    } finally {
      setBusy(false);
    }
  }

  const cardCount = useMemo(() => {
    const m = new Map<number, number>();
    for (const c of cards) m.set(c.user_id, (m.get(c.user_id) ?? 0) + 1);
    return m;
  }, [cards]);

  const shown = (users ?? []).filter((u) => u.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <PageHeader title={t.people.title} subtitle={t.people.subtitle} />

      <section className="panel">
        <h2>{t.people.addTitle}</h2>
        <form className="form" onSubmit={onSubmit}>
          <label className="field grow">
            <span>{t.people.name}</span>
            <input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t.people.namePlaceholder}
              maxLength={120}
              required
            />
          </label>
          <fieldset className="field">
            <legend>{t.people.role}</legend>
            <div className="segmented">
              {ROLES.map((r) => (
                <button
                  key={r}
                  type="button"
                  className={r === role ? "on" : ""}
                  aria-pressed={r === role}
                  title={t.people.roleHint[r]}
                  onClick={() => setRole(r)}
                >
                  {t.roles[r]}
                </button>
              ))}
            </div>
          </fieldset>
          {staff && (
            <div className="form-break">
              <label className="field grow">
                <span>{t.people.consoleLogin}</span>
                <input
                  className="mono"
                  value={login}
                  onChange={(e) => setLogin(e.target.value)}
                  pattern="[a-zA-Z0-9._\-]{3,64}"
                  autoComplete="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  required
                />
              </label>
              <label className="field grow">
                <span>{t.people.consolePassword}</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={8}
                  autoComplete="new-password"
                  required
                />
              </label>
            </div>
          )}
          <button type="submit" className="btn primary" disabled={busy || !canSubmit}>
            <IconPlus size={18} />
            {t.people.add}
          </button>
        </form>
        <p className="hint">{staff ? t.people.loginHint : t.people.roleHint[role]}</p>
        <FlashLine flash={flash} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            {t.people.title} <span className="count">{users?.length ?? ""}</span>
          </h2>
          <label className="search">
            <IconSearch size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.people.searchPlaceholder}
              aria-label={t.common.search}
            />
          </label>
        </div>

        {users === null ? (
          <p className="muted">{t.common.loading}</p>
        ) : shown.length === 0 ? (
          <Empty icon={<IconPeople size={22} />} text={users.length === 0 ? t.people.empty : t.people.noMatch} />
        ) : (
          <ul className="rows">
            {shown.map((u) => (
              <li key={u.id} className="row">
                <span className="avatar" aria-hidden>
                  {initials(u.name)}
                </span>
                <div className="row-main">
                  <strong>{u.name}</strong>
                  <span className="muted">
                    {u.login ? fmt(t.people.canSignIn, { login: u.login }) : t.people.roleHint[u.role]}
                  </span>
                </div>
                <span className={`pill role-${u.role}`}>{t.roles[u.role]}</span>
                <span className="row-num" title={t.people.cardsCount}>
                  {cardCount.get(u.id) ?? 0}
                  <small>{t.people.cardsCount}</small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}
