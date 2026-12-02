<div align="center">

# NFC Pass System

**Register NFC cards, decide at the gate whether a card may pass, and log every attempt.**

[![CI](https://github.com/artyom129/nfc-pass-system/actions/workflows/ci.yml/badge.svg)](https://github.com/artyom129/nfc-pass-system/actions/workflows/ci.yml)
![Python](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-0.165-009688?logo=fastapi&logoColor=white)
![SQLAlchemy](https://img.shields.io/badge/SQLAlchemy-2-D71F00)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-17-4169E1?logo=postgresql&logoColor=white)
![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![pytest](https://img.shields.io/badge/pytest-63%20tests-0A9EDC?logo=pytest&logoColor=white)
![i18n](https://img.shields.io/badge/UI-EN%20·%20RU%20·%20KZ-c8f25a)
![License](https://img.shields.io/badge/license-MIT-lightgrey)
![Version](https://img.shields.io/badge/version-0.2-c8f25a)

**Language:** **English** · [Русский](README.ru.md) · [Қазақша](README.kk.md)

![Overview](docs/screenshots/overview-en.png)

</div>

---

## 📌 Why this exists

A college or office turnstile runs the same loop every time: a card is tapped, a reader sends its ID somewhere, something decides yes or no, and the attempt is written down. This project is that "something", built as a small full-stack app: a FastAPI service that owns the decision and the log, a staff console for people and cards, and a phone that reads real NFC cards through Web NFC and acts as the gate reader.

It is a portfolio demo. Everything was exercised on my own test cards, and it never touches a real turnstile.

## 📝 Changelog

<details open>
<summary><b>v0.2</b> · gate console redesign</summary>

<br>

- The overview opens with the last pass: name, verdict, gate and the person's pass card drawn beside it
- Today's figures on one 2 × 2 board, a 24-hour chart by hour and activity per gate
- A top bar instead of the sidebar, and a live booth clock on the overview
- Access log rows start with a green or red tick, with gate and time in aligned columns
- Cards are drawn as mini passes, and the scanner as a wall reader with an LED
- The sign-in screen shows a card settling onto a reader
- Dark graphite look, Geologica and JetBrains Mono, short one-time animations
- Demo data with American names and about 50 passes over a school day

</details>

<details>
<summary><b>v0.1</b> · first release</summary>

<br>

- FastAPI service that answers allow or deny for a card UID and logs every attempt
- Staff sign-in with admin and guard roles
- People, cards, and an access log with filters and CSV export
- Web NFC scanner on Android Chrome, manual UID entry everywhere else
- English, Russian and Kazakh interface

</details>

## ✨ What it does

| | Feature |
|---|---|
| Sign-in | Staff sign in with a login and password; admins get the whole console, guards get the log and the scanner |
| Overview | The last pass with the person's card, today's allowed and denied passes, active and blocked cards, a 24-hour chart, activity per gate and the latest taps |
| People | Add students, guards and admins (staff get a console login), search the list, and see how many cards each person holds |
| Cards | Register a card UID to a person, block it, unblock it; duplicates and malformed UIDs get a plain-language message |
| Gate decision | `POST /scan` answers `allow` or `deny` with a reason: `ok`, `unknown_card`, `blocked` |
| Access log | Every scan is stored, unknown cards included; filter by result, gate and date, watch it refresh live, and export to CSV |
| Scanner | Android Chrome reads the card over Web NFC and shows a full-screen green or red answer with a haptic buzz and a session history; every other device types the UID by hand |
| Languages | English, Russian and Kazakh, remembered between visits, with the browser language as the first guess |
| Look | A dark graphite console in every OS theme; the layout holds from a 360 px phone to a desktop |

## 📸 Screens

<table>
  <tr>
    <td width="50%"><img src="docs/screenshots/login-en.png" alt="Sign-in"></td>
    <td width="50%"><img src="docs/screenshots/cards-en.png" alt="Cards"></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/screenshots/people-en.png" alt="People"></td>
    <td width="50%"><img src="docs/screenshots/overview-ru.png" alt="Overview in Russian"></td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/scanner-allow-ru.png" alt="Scanner: access granted" width="220">
  &nbsp;
  <img src="docs/screenshots/scanner-deny-ru.png" alt="Scanner: card blocked" width="220">
  &nbsp;
  <img src="docs/screenshots/log-kk-mobile.png" alt="Access log in Kazakh on a phone" width="220">
</p>

## 🏗️ Architecture

```mermaid
flowchart TD
    phone["Android phone · Chrome · Web NFC<br/>/scanner"]
    console["Staff console<br/>/ · /people · /cards · /log"]
    api["FastAPI<br/>validate UID → look up card → decide → log"]
    db[("PostgreSQL / SQLite<br/>users · cards · access_events")]

    phone -->|"POST /scan"| api
    console -->|"/auth /users /cards /events"| api
    api --> db
```

```
backend/
  app/
    main.py            app factory, CORS, routers
    models.py          users, cards, access_events
    schemas.py         request/response models, UID normalization
    security.py        scrypt password hashing, HMAC-signed session tokens
    deps.py            current user and role checks
    ratelimit.py       in-memory login throttle
    routers/           auth, users, cards, scan, events
    seed.py            demo people, cards and passes
  migrations/          Alembic (0001_initial, 0002_staff_logins)
  tests/               pytest, in-memory SQLite per test
frontend/
  app/                 login, overview, people, cards, log, scanner pages
  components/          app shell (top bar / phone tab bar), pass card, day chart, icons, shared UI
  lib/api.ts           typed API client (carries the session token)
  lib/auth.tsx         session, sign-in / sign-out, which pages each role may open
  lib/i18n.tsx         EN / RU / KZ dictionaries and formatting
  types/web-nfc.d.ts   Web NFC typings
```

Translations live in one typed file (`frontend/lib/i18n.tsx`). The Russian and Kazakh dictionaries are typed against the English one, so a missing key stops the TypeScript build.

## 👥 Accounts and roles

| Role | Signs in | Sees | Can do |
|---|---|---|---|
| Admin | yes | Overview, People, Cards, Log, Scanner | everything |
| Guard | yes | Log, Scanner | scan cards, read and export the log |
| Student | no | — | carry a card |

The server checks the role on every request and reads it from the database rather than the token, so changing someone's role takes hold at once. The browser only hides the pages a role has no use for. The real boundary is the API.

## 🔌 API

Every endpoint except `/auth/login` and `/health` expects `Authorization: Bearer <token>`. A missing or expired token returns `401`; a role that may not do something returns `403`.

| Method | Path | Who | Purpose |
|---|---|---|---|
| `POST` | `/auth/login` | anyone | `{login, password}` → `{token, expires_at, user}`; `401` on a wrong pair |
| `GET` | `/auth/me` | signed in | The current user, with their current role |
| `POST` | `/auth/logout` | signed in | Revokes every session of the current user (`204`) |
| `POST` | `/auth/password` | signed in | `{current_password, new_password}` → new token; other sessions are revoked |
| `POST` | `/scan` | `admin`, `guard` | Decide for `{uid, reader_id}`; always logs |
| `GET` | `/events` | `admin`, `guard` | Log; `reader_id`, `decision`, `date_from` (incl.), `date_to` (excl.), `limit` ≤ 200, `offset` |
| `GET` | `/events/export.csv` | `admin`, `guard` | The same filters, as a CSV file (newest 50 000 rows) |
| `GET` | `/events/readers` | `admin`, `guard` | Every gate that has reported a scan |
| `GET` / `POST` | `/cards` | `admin` | List / register (`409` on a duplicate UID, `404` on an unknown user) |
| `PATCH` | `/cards/{id}` | `admin` | `{status: "active" \| "blocked"}` |
| `GET` / `POST` | `/users` | `admin` | List / create people; staff may get `login` + `password` (`409` if the login is taken) |
| `GET` | `/health` | — | Liveness |

Interactive docs: `http://localhost:8000/docs` (turned off when `APP_ENV=production` unless `ENABLE_DOCS=true`).

```bash
TOKEN=$(curl -s -X POST localhost:8000/auth/login -H "Content-Type: application/json" \
     -d '{"login":"guard","password":"guard12345"}' | python -c "import sys, json; print(json.load(sys.stdin)['token'])")

curl -X POST localhost:8000/scan -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
     -d '{"uid":"04:a1:b2:c3:d4:e5:f6","reader_id":"main-gate"}'
# {"decision":"allow","reason":"ok","event_id":8,"card_id":1,"user_name":"Emily Carter"}
```

## 🚀 Run it locally

Requirements: Python 3.12, Node.js 22. PostgreSQL is optional; without `DATABASE_URL` the backend uses a local SQLite file.

**Backend**

```bash
cd backend
python -m venv .venv
.venv\Scripts\activate            # Windows; on macOS/Linux: source .venv/bin/activate
pip install -r requirements-dev.txt

# optional, PostgreSQL:
# set DATABASE_URL=postgresql+psycopg://USER:PASSWORD@localhost:5432/nfc_pass
# set SECRET_KEY=<long random string>   (otherwise sessions end on every restart)

alembic upgrade head
python -m app.seed                # 5 people, 4 cards, about 50 passes over the last day; logins admin/admin12345, guard/guard12345
uvicorn app.main:app --reload --port 8000
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                       # http://localhost:3000
```

Set `NEXT_PUBLIC_API_URL` if the API is not at `http://localhost:8000` (see `frontend/.env.example`). The backend allows the origins listed in `CORS_ORIGINS` (default `http://localhost:3000`).

**Tests**

```bash
cd backend && python -m pytest    # 63 tests
cd frontend && npm run lint && npm run build
```

## 📱 Scanning a real card from a phone

Web NFC only runs in a secure context, and `localhost` counts as one. The simplest setup uses USB debugging so the phone's `localhost` points at your computer:

```bash
adb reverse tcp:3000 tcp:3000
adb reverse tcp:8000 tcp:8000
```

Open `http://localhost:3000` in Chrome on the phone, sign in as `guard`, tap the circle and hold a card to the back of the phone. An unregistered card shows its UID in the session history; register it on the Cards page and tap again for the green screen.

## 🔒 Security notes

The console sits behind a login. Passwords are hashed with scrypt and session tokens are HMAC-SHA256-signed with a key derived from `SECRET_KEY`, both from the Python standard library with no extra dependencies. Roles are enforced on the server for every request.

- **Sessions can be revoked.** Every token carries the user's `token_version`; signing out (`/auth/logout`) or changing the password bumps it, so stolen or copied tokens stop working at once.
- **Brute force is throttled twice:** per client IP (all attempts) and per account (failed attempts), so spreading guesses over many IPs doesn't help. A wrong login and a wrong password take the same time to reject.
- **Strict input:** unknown JSON fields are rejected, gate ids may contain only letters, digits, space, `.`, `_`, `-`, names may not contain control or bidi-override characters, ids are range-checked, and request bodies over 16 KB get `413`. Validation errors never echo the submitted values back, so a password can't leak into a log.
- **Response headers:** the API sends `Content-Security-Policy: default-src 'none'`, `X-Frame-Options: DENY`, `nosniff`, `no-referrer`, `Cache-Control: no-store` and, in production, HSTS; it hides the `Server` header and never returns stack traces. The frontend sends its own CSP, frame and referrer headers.
- **CORS** allows only the listed origins, the `GET`/`POST`/`PATCH` methods and the `Authorization`/`Content-Type` headers.
- **Scans are rate-limited per user** (120 a minute by default), so a stolen session can't flood the log or enumerate UIDs at speed.
- **Production mode** (`APP_ENV=production`) refuses to start without a ≥ 32-character `SECRET_KEY` and an `ALLOWED_HOSTS` list, rejects `*` in `CORS_ORIGINS`, and turns off `/docs`. Behind a reverse proxy run `uvicorn --proxy-headers --forwarded-allow-ips=<proxy ip>` so throttling sees real client IPs.
- CI runs `pip-audit` and `npm audit` on every push.

Still deliberately simple:

- The token lives in `localStorage`; behind a real domain it belongs in an `HttpOnly` cookie, and the rate limits belong in a shared store (Redis) once there is more than one worker.
- The demo accounts (`admin` / `guard`) are printed on the sign-in page on purpose. Change them before anything real.
- The CSV export quotes any cell that would otherwise read as a spreadsheet formula. The log itself has no retention policy yet.

## ⚠️ What this is not

A card UID identifies a card; it does not prove the card is genuine. Many cards hand their UID to any reader, and some phones and cards can present an arbitrary one, so a UID check recognises a card without authenticating it. A real door uses cryptographic card authentication (MIFARE DESFire keys and the issuer's keys) at the reader. Web NFC is Chrome-on-Android only: no iPhone, no desktop browsers, and a few cards never expose a serial number at all, which is where the manual UID field takes over. The app itself returns a decision and nothing more. It drives no hardware and connects to no real access system.

## 🧰 Tech stack

Python · FastAPI · SQLAlchemy 2 · Alembic · psycopg · PostgreSQL · pytest · Next.js 15 · React 19 · TypeScript · Web NFC · GitHub Actions

---

<div align="center">

*Developed by [Koncha Artyom](https://github.com/artyom129). MIT license.*

</div>
