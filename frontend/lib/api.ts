export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

export type Role = "student" | "guard" | "admin";
export type CardStatus = "active" | "blocked";
export type Decision = "allow" | "deny";
export type Reason = "ok" | "unknown_card" | "blocked" | "passback" | "suspect_clone";

export interface User {
  id: number;
  name: string;
  role: Role;
  login: string | null;
}

/** Login and /auth/session reply. The session itself is an HttpOnly cookie JS never sees. */
export interface SessionInfo {
  csrf_token: string;
  expires_at: string;
  user: User;
}

export interface Card {
  id: number;
  uid: string;
  user_id: number;
  user_name: string;
  status: CardStatus;
  created_at: string;
}

export interface ScanResult {
  decision: Decision;
  reason: Reason;
  event_id: number;
  card_id: number | null;
  user_name: string | null;
}

export interface AccessEvent {
  id: number;
  card_id: number | null;
  user_name: string | null;
  uid: string;
  reader_id: string;
  decision: Decision;
  reason: Reason;
  created_at: string;
}

export interface EventPage {
  items: AccessEvent[];
  total: number;
  limit: number;
  offset: number;
}

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

// The session lives in an HttpOnly cookie the browser attaches by itself; page scripts can't
// read it, so an XSS can't steal it. State-changing calls also carry this CSRF token, which
// is kept only in memory and re-fetched from /auth/session after a reload.
let csrfToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setCsrfToken(token: string | null) {
  csrfToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Query = Record<string, string | number | undefined>;

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH";
  body?: unknown;
  query?: Query;
}

async function request(path: string, opts: RequestOptions): Promise<Response> {
  const url = new URL(path, API_URL);
  for (const [key, value] of Object.entries(opts.query ?? {})) {
    if (value !== undefined && value !== "") url.searchParams.set(key, String(value));
  }

  const headers: Record<string, string> = {};
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const method = opts.method ?? "GET";
  if (method !== "GET" && csrfToken) headers["X-CSRF-Token"] = csrfToken;

  let res: Response;
  try {
    res = await fetch(url, {
      method,
      headers,
      credentials: "include",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
  } catch {
    throw new ApiError(0, `Cannot reach the API at ${API_URL}`);
  }

  if (res.status === 401 && csrfToken) onUnauthorized?.();
  if (!res.ok) throw new ApiError(res.status, `Request failed with status ${res.status}`);
  return res;
}

export async function api<T>(path: string, opts: RequestOptions = {}): Promise<T> {
  const res = await request(path, opts);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

/** Downloads a file from the API (auth header included) and saves it in the browser. */
export async function download(path: string, filename: string, query?: Query): Promise<void> {
  const blob = await (await request(path, { query })).blob();
  const href = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

/** Start of the viewer's local day, as an ISO instant. */
export function startOfTodayIso(): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}
