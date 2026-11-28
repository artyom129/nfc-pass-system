"use client";

import { useEffect, useState } from "react";
import { AccessEvent, ApiError } from "@/lib/api";
import { Dict, useI18n } from "@/lib/i18n";
import { IconCheck, IconGate, IconX } from "./icons";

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

export function EventRow({ ev, unknownLabel }: { ev: AccessEvent; unknownLabel: string }) {
  const { t, relative, dateTime } = useI18n();
  const ok = ev.decision === "allow";
  return (
    <li className="event">
      <span className={`event-dot ${ev.decision}`} aria-label={t.decision[ev.decision]}>
        {ok ? <IconCheck size={16} /> : <IconX size={16} />}
      </span>
      <div className="event-main">
        <div className="event-who">
          {ev.user_name ?? <span className="muted">{unknownLabel}</span>}
        </div>
        <div className="event-meta">
          <span className="mono">{ev.uid}</span>
          {/* The name line already says "unknown card", so don't repeat the reason. */}
          {ev.reason !== "unknown_card" && (
            <span className={`event-reason ${ev.decision}`}>{t.reason[ev.reason]}</span>
          )}
        </div>
      </div>
      <div className="event-side">
        <span className="chip">
          <IconGate size={14} />
          {ev.reader_id}
        </span>
        <time dateTime={ev.created_at} title={dateTime(ev.created_at)}>
          {relative(ev.created_at)}
        </time>
      </div>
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
