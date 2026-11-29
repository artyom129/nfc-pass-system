"use client";

import { AccessEvent } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const HOUR = 60 * 60 * 1000;

/** Start of the 24-hour window the chart shows: the top of the hour, 23 hours ago. */
export function dayWindowStart(now = new Date()): Date {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  return new Date(start.getTime() - 23 * HOUR);
}

interface Slot {
  hour: number;
  allowed: number;
  denied: number;
}

function bucket(events: AccessEvent[], from: Date): Slot[] {
  const slots: Slot[] = Array.from({ length: 24 }, (_, i) => ({
    hour: new Date(from.getTime() + i * HOUR).getHours(),
    allowed: 0,
    denied: 0,
  }));
  for (const ev of events) {
    const i = Math.floor((new Date(ev.created_at).getTime() - from.getTime()) / HOUR);
    if (i < 0 || i > 23) continue;
    if (ev.decision === "allow") slots[i].allowed++;
    else slots[i].denied++;
  }
  return slots;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

/**
 * Passes per hour over the last day. Allowed passes are the grey part of each bar,
 * denials sit on top in red, and the current hour is drawn in ink with the LED under it.
 */
export function DayChart({ events, from }: { events: AccessEvent[] | null; from: Date }) {
  const { t } = useI18n();
  const slots = bucket(events ?? [], from);
  const tallest = Math.max(1, ...slots.map((s) => s.allowed + s.denied));
  const allowed = slots.reduce((sum, s) => sum + s.allowed, 0);
  const denied = slots.reduce((sum, s) => sum + s.denied, 0);
  const nothing = events !== null && allowed + denied === 0;

  return (
    <section className="panel day">
      <div className="panel-head">
        <h2>{t.overview.dayTitle}</h2>
        <div className="day-legend">
          <span>
            {t.overview.dayAllowed} <b className="mono">{allowed}</b>
          </span>
          <span className="k-deny">
            {t.overview.dayDenied} <b className="mono">{denied}</b>
          </span>
          <span className="k-now">{t.overview.dayNow}</span>
        </div>
      </div>

      <div className="bars" role="img" aria-label={`${t.overview.dayTitle}: ${allowed} / ${denied}`}>
        {events !== null &&
          slots.map((s, i) => {
            const total = s.allowed + s.denied;
            return (
              <div
                key={i}
                className={`bar${i === 23 ? " now" : ""}`}
                style={{ "--i": i } as React.CSSProperties}
                title={`${pad2(s.hour)}:00  ·  ${t.overview.dayAllowed} ${s.allowed}  ·  ${t.overview.dayDenied} ${s.denied}`}
              >
                {total > 0 && (
                  <>
                    <span className="a" style={{ height: `${(s.allowed / tallest) * 100}%` }} />
                    <span className="d" style={{ height: `${(s.denied / tallest) * 100}%` }} />
                  </>
                )}
              </div>
            );
          })}
        {nothing && <p className="day-empty">{t.overview.dayEmpty}</p>}
      </div>

      <div className="hours" aria-hidden>
        {slots.map((s, i) => (
          <span key={i} className={i === 23 ? "now" : ""}>
            {i % 3 === 2 ? pad2(s.hour) : ""}
          </span>
        ))}
      </div>
    </section>
  );
}
