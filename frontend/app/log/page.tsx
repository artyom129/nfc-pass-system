"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Empty, EventRow, PageHeader, errorText } from "@/components/ui";
import { IconDownload, IconLog, IconRefresh } from "@/components/icons";
import { api, Decision, download, EventPage } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

const PAGE_SIZE = 20;

export default function LogPage() {
  const { t, fmt } = useI18n();
  const [reader, setReader] = useState("");
  const [decision, setDecision] = useState<Decision | "">("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [offset, setOffset] = useState(0);
  const [page, setPage] = useState<EventPage | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [readers, setReaders] = useState<string[]>([]);

  const filterQuery = useMemo(
    () => ({
      reader_id: reader.trim() || undefined,
      decision: decision || undefined,
      // <input type="date"> gives local calendar days; send local midnight as an instant.
      date_from: dateFrom ? new Date(`${dateFrom}T00:00`).toISOString() : undefined,
      date_to: dateTo ? nextDay(dateTo).toISOString() : undefined,
    }),
    [reader, decision, dateFrom, dateTo],
  );

  const load = useCallback(async () => {
    try {
      api<string[]>("/events/readers").then(setReaders, () => {});
      const data = await api<EventPage>("/events", {
        query: { ...filterQuery, limit: PAGE_SIZE, offset },
      });
      setPage(data);
      setError(null);
    } catch (e) {
      setError(e);
    }
  }, [filterQuery, offset]);

  const [exporting, setExporting] = useState(false);
  async function exportCsv() {
    setExporting(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      await download("/events/export.csv", `access-log-${stamp}.csv`, filterQuery);
    } catch (e) {
      setError(e);
    } finally {
      setExporting(false);
    }
  }

  // Live updates only on the first page, so paging back through history stays stable.
  const live = offset === 0;
  useEffect(() => {
    void load();
    if (!live) return;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load, live]);

  const filtered = reader || decision || dateFrom || dateTo;
  function reset() {
    setReader("");
    setDecision("");
    setDateFrom("");
    setDateTo("");
    setOffset(0);
  }
  const change =
    <T,>(set: (v: T) => void) =>
    (v: T) => {
      set(v);
      setOffset(0);
    };

  const total = page?.total ?? 0;
  const items = page?.items ?? [];

  return (
    <>
      <PageHeader
        title={t.log.title}
        subtitle={t.log.subtitle}
        actions={
          <>
            {live && (
              <span className="live">
                <span className="live-dot" />
                {t.log.live}
              </span>
            )}
            <button type="button" className="btn ghost" onClick={() => void load()}>
              <IconRefresh size={16} />
              {t.common.refresh}
            </button>
            <button type="button" className="btn ghost" onClick={exportCsv} disabled={exporting || total === 0}>
              <IconDownload size={16} />
              {t.log.export}
            </button>
          </>
        }
      />

      <section className="panel">
        <div className="filters">
          <fieldset className="field">
            <legend>{t.log.result}</legend>
            <div className="segmented">
              {(["", "allow", "deny"] as const).map((d) => (
                <button
                  key={d || "all"}
                  type="button"
                  className={`${d === decision ? "on" : ""} ${d}`}
                  aria-pressed={d === decision}
                  onClick={() => change(setDecision)(d)}
                >
                  {d === "" ? t.log.all : t.decision[d]}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="field">
            <span>{t.log.reader}</span>
            <select value={reader} onChange={(e) => change(setReader)(e.target.value)}>
              <option value="">{t.log.anyReader}</option>
              {readers.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span>{t.log.from}</span>
            <input type="date" value={dateFrom} onChange={(e) => change(setDateFrom)(e.target.value)} />
          </label>
          <label className="field">
            <span>{t.log.to}</span>
            <input type="date" value={dateTo} onChange={(e) => change(setDateTo)(e.target.value)} />
          </label>
          {filtered && (
            <button type="button" className="btn ghost" onClick={reset}>
              {t.log.clear}
            </button>
          )}
        </div>

        {error !== null && <p className="flash err">{errorText(error, t)}</p>}

        {page && items.length === 0 ? (
          <Empty icon={<IconLog size={22} />} text={t.log.empty} />
        ) : (
          <ul className="events">
            {items.map((ev) => (
              <EventRow key={ev.id} ev={ev} unknownLabel={t.log.unknownPerson} />
            ))}
          </ul>
        )}

        {total > PAGE_SIZE && (
          <div className="pager">
            <button
              type="button"
              className="btn ghost"
              disabled={offset === 0}
              onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
            >
              {t.log.prev}
            </button>
            <span className="muted">
              {fmt(t.log.range, { from: offset + 1, to: Math.min(offset + PAGE_SIZE, total), total })}
            </span>
            <button
              type="button"
              className="btn ghost"
              disabled={offset + PAGE_SIZE >= total}
              onClick={() => setOffset(offset + PAGE_SIZE)}
            >
              {t.log.next}
            </button>
          </div>
        )}
      </section>
    </>
  );
}

function nextDay(day: string): Date {
  const d = new Date(`${day}T00:00`);
  d.setDate(d.getDate() + 1);
  return d;
}
