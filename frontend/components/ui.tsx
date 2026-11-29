"use client";

import { useEffect, useState } from "react";
import { AccessEvent, ApiError } from "@/lib/api";
import { Dict, useI18n } from "@/lib/i18n";
import { IconCheck, IconX } from "./icons";

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

export function errorText(e: unknown, t: Dict, overrides: Partial<Record<number, string>> = {}): string {
  if (e instanceof ApiError) {
    if (overrides[e.status]) return overrides[e.status]!;
    if (e.status === 0) return t.common.apiDown;
    if (e.status === 422) return t.common.invalidInput;
  }
  return t.common.genericError;
}

export type Flash = { kind: "ok" | "err"; text: string } | null;

/** Short-lived message under a form. Errors stay until replaced; successes fade after 3s. */
export function useFlash(): [Flash, (f: Flash) => void] {
  const [flash, setFlash] = useState<Flash>(null);
  useEffect(() => {
    if (flash?.kind !== "ok") return;
    const id = setTimeout(() => setFlash(null), 3000);
    return () => clearTimeout(id);
  }, [flash]);
  return [flash, setFlash];
}

export function FlashLine({ flash }: { flash: Flash }) {
  if (!flash) return null;
  return (
    <p className={`flash ${flash.kind}`} role={flash.kind === "err" ? "alert" : "status"}>
      {flash.kind === "ok" ? <IconCheck size={16} /> : <IconX size={16} />}
      {flash.text}
    </p>
  );
}

/**
 * One pass, read left to right the way a guard scans it: verdict, who, which gate, when.
 * The verdict is a thin coloured tick rather than an icon, so a column of them reads at a glance.
 */
export function EventRow({ ev, unknownLabel }: { ev: AccessEvent; unknownLabel: string }) {
  const { t, relative, dateTime } = useI18n();
  return (
    <li className={`event ${ev.decision}`}>
      <span className="event-tick" role="img" aria-label={t.decision[ev.decision]} />
      <div className="event-main">
        <div className="event-who">
          {ev.user_name ?? <span className="muted">{unknownLabel}</span>}
        </div>
        <div className="event-meta">
          <span className="mono">{ev.uid}</span>
          {/* Only a refusal needs words; an unknown card already says so on the name line. */}
          {ev.decision === "deny" && ev.reason !== "unknown_card" && (
            <span className={`event-reason ${ev.decision}`}>{t.reason[ev.reason]}</span>
          )}
        </div>
      </div>
      <span className="event-gate mono">{ev.reader_id}</span>
      <time className="event-time" dateTime={ev.created_at} title={dateTime(ev.created_at)}>
        {relative(ev.created_at)}
      </time>
    </li>
  );
}

export function Empty({ icon, text, action }: { icon: React.ReactNode; text: string; action?: React.ReactNode }) {
  return (
    <div className="empty">
      <span className="empty-icon">{icon}</span>
      <p>{text}</p>
      {action}
    </div>
  );
}
