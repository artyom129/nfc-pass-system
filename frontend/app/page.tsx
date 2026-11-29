"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { DayChart, dayWindowStart } from "@/components/DayChart";
import { PassCard } from "@/components/PassCard";
import { EventRow, PageHeader, Empty, errorText } from "@/components/ui";
import { IconArrow, IconCard, IconCheck, IconGate, IconLog, IconPeople, IconScan } from "@/components/icons";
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
  lastDay: AccessEvent[];
}

// The dashboard sits open on the guard's screen all shift, so it quietly refreshes.
const REFRESH_MS = 5000;

/** The booth clock. Guards read times off the log, so the console shows its own. */
function ConsoleClock() {
  const { locale } = useI18n();
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  if (!now) return null;
  return (
    <div className="clock">
      <span className="live-dot" aria-hidden />
      <time dateTime={now.toISOString()}>
        {now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false })}
      </time>
      <small>{now.toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "long" })}</small>
    </div>
  );
}

/**
 * The hero of the overview: whoever tapped last, large enough to read from the door,
 * with their card drawn next to it. A new pass swaps it in with a short drop.
 */
function LastPass({ ev, loaded }: { ev: AccessEvent | null; loaded: boolean }) {
  const { t, relative } = useI18n();

  if (!ev) {
    return (
      <section className="spot idle">
        <div className="spot-main">
          <span className="spot-kicker">{t.overview.lastPass}</span>
          <div className="spot-name">{loaded ? t.overview.noPassYet : "–"}</div>
        </div>
      </section>
    );
  }

  const name = ev.user_name ?? t.overview.unknownPerson;
  const cardLabel =
    ev.reason === "unknown_card" ? t.scanner.unknownPerson : ev.reason === "blocked" ? t.status.blocked : t.status.active;

  return (
    <section className={`spot ${ev.decision}`}>
      <div className="spot-main">
        <span className="spot-kicker">{t.overview.lastPass}</span>
        <div className="spot-verdict">{t.decision[ev.decision]}</div>
        <div className="spot-name">{name}</div>
        <div className="spot-meta">
          <span className="mono">{ev.reader_id}</span>
          <time dateTime={ev.created_at}>{relative(ev.created_at)}</time>
          {ev.decision === "deny" && <span className="spot-reason">{t.reason[ev.reason]}</span>}
        </div>
      </div>
      <div className="spot-card">
        <PassCard name={name} uid={ev.uid} label={cardLabel} blocked={ev.decision === "deny"} />
      </div>
    </section>
  );
}

interface GateLine {
  id: string;
  allowed: number;
  denied: number;
  last: string;
}

/** Folds the last day of events into one line per gate, busiest first. */
function byGate(events: AccessEvent[]): GateLine[] {
  const gates = new Map<string, GateLine>();
  for (const ev of events) {
    const g = gates.get(ev.reader_id) ?? { id: ev.reader_id, allowed: 0, denied: 0, last: ev.created_at };
    if (ev.decision === "allow") g.allowed++;
    else g.denied++;
    if (ev.created_at > g.last) g.last = ev.created_at;
    gates.set(ev.reader_id, g);
  }
  return [...gates.values()].sort((a, b) => b.allowed + b.denied - (a.allowed + a.denied));
}

export default function OverviewPage() {
  const { t, relative } = useI18n();
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [dayFrom, setDayFrom] = useState(() => dayWindowStart());

  const load = useCallback(async () => {
    try {
      const today = startOfTodayIso();
      const from = dayWindowStart();
      const [allowed, denied, recent, lastDay, cards, users] = await Promise.all([
        api<EventPage>("/events", { query: { decision: "allow", date_from: today, limit: 1 } }),
        api<EventPage>("/events", { query: { decision: "deny", date_from: today, limit: 1 } }),
        api<EventPage>("/events", { query: { limit: 6 } }),
        // 200 is the API's page cap, plenty for one gate's day in a demo.
        api<EventPage>("/events", { query: { date_from: from.toISOString(), limit: 200 } }),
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
        lastDay: lastDay.items,
      });
      setDayFrom(from);
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, []);

  useEffect(() => {
    void load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, [load]);

  const steps = [
    { done: (stats?.people ?? 0) > 0, title: t.overview.step1, text: t.overview.step1Text, href: "/people", Icon: IconPeople },
    { done: (stats?.cards ?? 0) > 0, title: t.overview.step2, text: t.overview.step2Text, href: "/cards", Icon: IconCard },
    { done: (stats?.events ?? 0) > 0, title: t.overview.step3, text: t.overview.step3Text, href: "/scanner", Icon: IconScan },
  ];
  // Once everything is set up the checklist is just noise, so it steps aside for the gates.
  const setupDone = stats !== null && steps.every((s) => s.done);
  const gates = byGate(stats?.lastDay ?? []);
  const busiest = Math.max(1, ...gates.map((g) => g.allowed + g.denied));

  // Show a dash until the first load lands, so the figures don't flash zeros.
  const show = (n: number | undefined) => (stats ? n : "–");

  return (
    <>
      <PageHeader title={t.overview.title} subtitle={t.overview.subtitle} actions={<ConsoleClock />} />
      {error !== null && <p className="flash err">{errorText(error, t)}</p>}

      <div className="hero-row">
        <LastPass key={stats?.recent[0]?.id ?? "none"} ev={stats?.recent[0] ?? null} loaded={stats !== null} />

        <section className="board">
        <div className="stat allow">
          <span className="stat-label">{t.overview.allowedToday}</span>
          <span className="stat-value">{show(stats?.allowed)}</span>
        </div>
        <div className="stat deny">
          <span className="stat-label">{t.overview.deniedToday}</span>
          <span className="stat-value">{show(stats?.denied)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t.overview.activeCards}</span>
          <span className="stat-value">{show(stats?.active)}</span>
        </div>
        <div className="stat">
          <span className="stat-label">{t.overview.blockedCards}</span>
          <span className="stat-value">{show(stats?.blocked)}</span>
        </div>
        </section>
      </div>

      <DayChart events={stats?.lastDay ?? null} from={dayFrom} />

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

        {setupDone || stats === null ? (
          <section className="panel">
            <h2>{t.overview.gatesTitle}</h2>
            {stats && gates.length === 0 ? (
              <Empty icon={<IconGate size={22} />} text={t.overview.gatesEmpty} />
            ) : (
              <ul className="gates">
                {gates.map((g) => (
                  <li key={g.id}>
                    <div className="gate-line">
                      <span className="mono">{g.id}</span>
                      <span className="gate-count mono" title={`${t.overview.dayAllowed} / ${t.overview.dayDenied}`}>
                        {g.allowed} / <span className="d">{g.denied}</span>
                      </span>
                    </div>
                    {/* Width is the gate's share of the busiest gate; red is its denials. */}
                    <div className="gate-bar" style={{ width: `${((g.allowed + g.denied) / busiest) * 100}%` }}>
                      <span className="a" style={{ flex: g.allowed }} />
                      <span className="d" style={{ flex: g.denied }} />
                    </div>
                    <time className="gate-seen" dateTime={g.last}>
                      {relative(g.last)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : (
          <section className="panel">
            <h2>{t.overview.setupTitle}</h2>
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
        )}
      </div>
    </>
  );
}
