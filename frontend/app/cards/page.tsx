"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Empty, FlashLine, PageHeader, errorText, useFlash } from "@/components/ui";
import { IconCard, IconLock, IconPlus, IconScan, IconSearch, IconUnlock } from "@/components/icons";
import { api, Card, User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

export default function CardsPage() {
  const { t, dateTime } = useI18n();
  const [cards, setCards] = useState<Card[] | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState("");
  const [uid, setUid] = useState("");
  const [userId, setUserId] = useState("");
  const [busy, setBusy] = useState(false);
  const [flash, setFlash] = useFlash();

  const load = useCallback(async () => {
    try {
      const [c, u] = await Promise.all([
        api<Card[]>("/cards"),
        api<User[]>("/users"),
      ]);
      setCards(c);
      setUsers(u);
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
      await api<Card>("/cards", {
        method: "POST",
        body: { uid: uid.trim(), user_id: Number(userId) },
      });
      setUid("");
      await load();
      setFlash({ kind: "ok", text: t.cards.registered });
    } catch (err) {
      setFlash({ kind: "err", text: errorText(err, t, { 409: t.cards.duplicate, 404: t.cards.ownerMissing }) });
    } finally {
      setBusy(false);
    }
  }

  async function toggle(card: Card) {
    const next = card.status === "active" ? "blocked" : "active";
    try {
      await api<Card>(`/cards/${card.id}`, { method: "PATCH", body: { status: next } });
      await load();
      setFlash({ kind: "ok", text: next === "blocked" ? t.cards.blockedMsg : t.cards.unblockedMsg });
    } catch (err) {
      setFlash({ kind: "err", text: errorText(err, t) });
    }
  }

  const q = query.trim().toLowerCase().replace(/[\s:-]/g, "");
  const shown = (cards ?? []).filter(
    (c) => !q || c.uid.toLowerCase().includes(q) || c.user_name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  return (
    <>
      <PageHeader title={t.cards.title} subtitle={t.cards.subtitle} />

      <section className="panel">
        <h2>{t.cards.addTitle}</h2>
        {users.length === 0 && cards !== null ? (
          <Empty
            icon={<IconCard size={22} />}
            text={t.cards.needPeople}
            action={
              <Link href="/people" className="btn primary">
                {t.people.addTitle}
              </Link>
            }
          />
        ) : (
          <>
            <form className="form" onSubmit={onSubmit}>
              <label className="field grow">
                <span>{t.cards.uid}</span>
                <input
                  className="mono"
                  value={uid}
                  onChange={(e) => setUid(e.target.value)}
                  placeholder="04:A1:B2:C3"
                  autoCapitalize="characters"
                  spellCheck={false}
                  required
                />
              </label>
              <label className="field grow">
                <span>{t.cards.owner}</span>
                <select value={userId} onChange={(e) => setUserId(e.target.value)} required>
                  <option value="" disabled>
                    {t.cards.chooseOwner}
                  </option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name} · {t.roles[u.role]}
                    </option>
                  ))}
                </select>
              </label>
              <button type="submit" className="btn primary" disabled={busy || !uid.trim() || !userId}>
                <IconPlus size={18} />
                {t.cards.register}
              </button>
            </form>
            <p className="hint">
              <IconScan size={16} />
              {t.cards.uidHint}
            </p>
          </>
        )}
        <FlashLine flash={flash} />
      </section>

      <section className="panel">
        <div className="panel-head">
          <h2>
            {t.cards.title} <span className="count">{cards?.length ?? ""}</span>
          </h2>
          <label className="search">
            <IconSearch size={16} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t.cards.searchPlaceholder}
              aria-label={t.common.search}
            />
          </label>
        </div>

        {cards === null ? (
          <p className="muted">{t.common.loading}</p>
        ) : shown.length === 0 ? (
          <Empty icon={<IconCard size={22} />} text={cards.length === 0 ? t.cards.empty : t.cards.noMatch} />
        ) : (
          <ul className="rows">
            {shown.map((c) => (
              <li key={c.id} className={`row card-row ${c.status}`}>
                <span className="card-chip" aria-hidden>
                  <IconCard size={20} />
                </span>
                <div className="row-main">
                  <strong className="mono">{c.uid}</strong>
                  <span className="muted">
                    {c.user_name} · {t.cards.since} {dateTime(c.created_at)}
                  </span>
                </div>
                <span className={`pill ${c.status}`}>{t.status[c.status]}</span>
                <button
                  type="button"
                  className={`btn ${c.status === "active" ? "ghost danger" : "ghost"}`}
                  onClick={() => toggle(c)}
                >
                  {c.status === "active" ? <IconLock size={16} /> : <IconUnlock size={16} />}
                  {c.status === "active" ? t.cards.block : t.cards.unblock}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
