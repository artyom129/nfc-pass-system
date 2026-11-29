"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { PageHeader, errorText } from "@/components/ui";
import { IconCheck, IconGate, IconNfc, IconX } from "@/components/icons";
import { api, ScanResult } from "@/lib/api";
import { useI18n } from "@/lib/i18n";

type NfcState = "checking" | "unsupported" | "idle" | "scanning";
type Shown = ScanResult & { uid: string; at: number };

const GATE_KEY = "nfc-pass.reader-id";
const REPEAT_WINDOW_MS = 2000;
const RESULT_MS = 4000;

function loadGate(): string {
  try {
    return localStorage.getItem(GATE_KEY) || "gate-1";
  } catch {
    return "gate-1";
  }
}

function saveGate(value: string) {
  try {
    localStorage.setItem(GATE_KEY, value);
  } catch {
    // storage unavailable — the value just won't persist
  }
}

export default function ScannerPage() {
  const { t } = useI18n();
  const [nfc, setNfc] = useState<NfcState>("checking");
  const [gate, setGate] = useState("gate-1");
  const [manualUid, setManualUid] = useState("");
  const [result, setResult] = useState<Shown | null>(null);
  const [history, setHistory] = useState<Shown[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const lastRef = useRef<{ uid: string; at: number } | null>(null);
  const gateRef = useRef(gate);
  const tRef = useRef(t);

  useEffect(() => {
    setGate(loadGate());
    setNfc("NDEFReader" in window && window.isSecureContext ? "idle" : "unsupported");
    return () => abortRef.current?.abort();
  }, []);

  useEffect(() => {
    gateRef.current = gate;
    tRef.current = t;
  }, [gate, t]);

  // The big result fades back to the waiting state so the next person sees a clean screen.
  useEffect(() => {
    if (!result) return;
    const id = setTimeout(() => setResult(null), RESULT_MS);
    return () => clearTimeout(id);
  }, [result]);

  const submit = useCallback(async (uid: string) => {
    const tt = tRef.current;
    const reader = gateRef.current.trim();
    if (!reader) {
      setError(tt.scanner.needGate);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await api<ScanResult>("/scan", { method: "POST", body: { uid, reader_id: reader } });
      const shown = { ...res, uid: uid.replace(/[\s:-]/g, "").toUpperCase(), at: Date.now() };
      setResult(shown);
      setHistory((h) => [shown, ...h].slice(0, 8));
      navigator.vibrate?.(res.decision === "allow" ? 80 : [60, 60, 60]);
    } catch (e) {
      setResult(null);
      setError(errorText(e, tt));
    } finally {
      setBusy(false);
    }
  }, []);

  async function startNfc() {
    if (!window.NDEFReader) return;
    setError(null);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const reader = new window.NDEFReader();
      reader.onreading = (event) => {
        const uid = event.serialNumber;
        if (!uid) {
          setError(tRef.current.scanner.noSerial);
          return;
        }
        // Phones fire several reading events while a card rests on them.
        const now = Date.now();
        const last = lastRef.current;
        if (last && last.uid === uid && now - last.at < REPEAT_WINDOW_MS) return;
        lastRef.current = { uid, at: now };
        void submit(uid);
      };
      reader.onreadingerror = () => setError(tRef.current.scanner.readError);
      await reader.scan({ signal: controller.signal });
      setNfc("scanning");
    } catch (e) {
      setNfc("idle");
      setError(
        e instanceof DOMException && e.name === "NotAllowedError"
          ? t.scanner.permissionDenied
          : t.scanner.startFailed,
      );
    }
  }

  function stopNfc() {
    abortRef.current?.abort();
    abortRef.current = null;
    setNfc("idle");
  }

  function onManual(e: FormEvent) {
    e.preventDefault();
    if (manualUid.trim()) void submit(manualUid.trim());
  }

  const padState = result ? result.decision : busy ? "busy" : nfc === "scanning" ? "scanning" : "idle";
  const padClickable = nfc === "idle" && !result && !busy;

  return (
    <div className="scanner">
      <PageHeader title={t.scanner.title} subtitle={t.scanner.subtitle} />

      <label className="gate-field">
        <IconGate size={18} />
        <span>{t.scanner.gate}</span>
        <input
          value={gate}
          maxLength={64}
          onChange={(e) => {
            setGate(e.target.value);
            saveGate(e.target.value);
          }}
          aria-describedby="gate-hint"
        />
      </label>
      <p id="gate-hint" className="hint center">
        {t.scanner.gateHint}
      </p>

      {/* Looks like the wall unit on purpose: the LED strip on top mirrors the result. */}
      <div className={`reader ${padState}`}>
        <span className="reader-led" />
        <button
          type="button"
          className={`pad ${padState}`}
          onClick={padClickable ? startNfc : undefined}
          disabled={!padClickable && nfc !== "scanning"}
          aria-live="polite"
        >
          <span className="ring r1" />
          <span className="ring r2" />
          <span className="pad-face">
            {result ? (
              <>
                {result.decision === "allow" ? <IconCheck size={56} /> : <IconX size={56} />}
                <strong>{result.decision === "allow" ? t.scanner.allowed : t.scanner.denied}</strong>
                <span>{result.user_name ?? t.scanner.unknownPerson}</span>
                {result.reason !== "ok" && <small>{t.reason[result.reason]}</small>}
              </>
            ) : (
              <>
                <IconNfc size={52} />
                <strong>
                  {busy
                    ? t.scanner.checking
                    : nfc === "scanning"
                      ? t.scanner.waiting
                      : nfc === "idle"
                        ? t.scanner.tapToStart
                        : t.scanner.waiting}
                </strong>
                {nfc === "scanning" && !busy && <span>{t.scanner.scanning}</span>}
              </>
            )}
          </span>
        </button>
        <span className="reader-foot">
          <IconGate size={14} />
          {gate.trim() || "–"}
        </span>
        {nfc === "scanning" && (
          <button type="button" className="btn ghost stop" onClick={stopNfc}>
            {t.scanner.stop}
          </button>
        )}
      </div>

      {error && (
        <p className="flash err" role="alert">
          <IconX size={16} />
          {error}
        </p>
      )}

      <form className="manual" onSubmit={onManual}>
        <label className="field grow">
          <span>{t.scanner.manual}</span>
          <input
            className="mono"
            placeholder={t.scanner.manualPlaceholder}
            value={manualUid}
            onChange={(e) => setManualUid(e.target.value)}
            autoCapitalize="characters"
            spellCheck={false}
          />
        </label>
        <button type="submit" className="btn primary" disabled={busy || !manualUid.trim()}>
          {t.scanner.check}
        </button>
      </form>

      {nfc === "unsupported" && (
        <div className="notice">
          <strong>{t.scanner.unsupportedTitle}</strong>
          <p>{t.scanner.unsupportedText}</p>
        </div>
      )}

      <section className="history">
        <h2>{t.scanner.history}</h2>
        {history.length === 0 ? (
          <p className="muted">{t.scanner.noHistory}</p>
        ) : (
          <ul>
            {history.map((h) => (
              <li key={h.event_id}>
                <span className={`event-tick ${h.decision}`} role="img" aria-label={t.decision[h.decision]} />
                <span className="grow">{h.user_name ?? t.scanner.unknownPerson}</span>
                <span className="mono muted">{h.uid}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
