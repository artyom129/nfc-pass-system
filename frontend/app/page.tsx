"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { EventRow, PageHeader, Empty, errorText } from "@/components/ui";
import { IconArrow, IconCard, IconCheck, IconLog, IconPeople, IconScan } from "@/components/icons";
import { AccessEvent, api, Card, EventPage, startOfTodayIso, User } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

interface Stats {
  allowed: number;
  denied: number;
  active: number;
  blocked: number;
  people: number;
  cards: number;
  events: number;
  recent: AccessEvent[];
}

export default function OverviewPage() {
  const { t } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = useCallback(async () => {
    try {
      const today = startOfTodayIso();
      const [allowed, denied, recent, cards, users] = await Promise.all([
        api<EventPage>("/events", { query: { decision: "allow", date_from: today, limit: 1 } }),
        api<EventPage>("/events", { query: { decision: "deny", date_from: today, limit: 1 } }),
        api<EventPage>("/events", { query: { limit: 6 } }),
        api<Card[]>("/cards"),
        api<User[]>("/users"),
      ]);
      setStats({
        allowed: allowed.total,
        denied: denied.total,
        active: cards.filter((c) => c.status === "active").length,
        blocked: cards.filter((c) => c.status === "blocked").length,
        people: users.length,
        cards: cards.length,
        events: recent.total,
        recent: recent.items,
      });
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load]);

  const steps = [
    { done: (stats?.people ?? 0) > 0, title: t.overview.step1, text: t.overview.step1Text, href: "/people", Icon: IconPeople },
    { done: (stats?.cards ?? 0) > 0, title: t.overview.step2, text: t.overview.step2Text, href: "/cards", Icon: IconCard },
    { done: (stats?.events ?? 0) > 0, title: t.overview.step3, text: t.overview.step3Text, href: "/scanner", Icon: IconScan },
  ];
  const setupDone = stats !== null && steps.every((s) => s.done);
  const v = (n: number | undefined) => (stats ? n : "–");

  return (
    <>
      <PageHeader title={t.overview.title} subtitle={t.overview.subtitle} />
      {error !== null && <p className="flash err">{errorText(error, t)}</p>}

      <section className="stats">
        <div className="stat allow">
          <span className="stat-label">{t.overview.allowedToday}</span>
          <span className="stat-value">{v(stats?.allowed)}</span>
        </div>
        <div className="stat deny">
          <span className="stat-label">{t.overview.deniedToday}</span>
          <span className="stat-value">{v(stats?.denied)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t.overview.activeCards}</span>
          <span className="stat-value">{v(stats?.active)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t.overview.blockedCards}</span>
          <span className="stat-value">{v(stats?.blocked)}</span>
        </div>
      </section>

      <div className="overview-grid">
        <section className="panel">
          <div className="panel-head">
            <h2>{t.overview.recent}</h2>
            <Link href="/log" className="link">
              {t.overview.viewAll}
              <IconArrow size={16} />
            </Link>
          </div>
          {stats && stats.recent.length === 0 ? (
            <Empty icon={<IconLog size={22} />} text={t.overview.noEvents} />
          ) : (
            <ul className="events">
              {stats?.recent.map((ev) => (
                <EventRow key={ev.id} ev={ev} unknownLabel={t.overview.unknownPerson} />
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>{t.overview.setupTitle}</h2>
          {setupDone && <p className="flash ok">{t.overview.setupDone}</p>}
          <ol className="steps">
            {steps.map(({ done, title, text, href, Icon }, i) => (
              <li key={href} className={done ? "done" : ""}>
                <span className="step-num">{done ? <IconCheck size={16} /> : i + 1}</span>
                <div>
                  <strong>{title}</strong>
                  <p>{text}</p>
                </div>
                <Link href={href} className="icon-btn" aria-label={`${t.overview.go}: ${title}`}>
                  <Icon size={18} />
                </Link>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
