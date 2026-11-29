# Upwork Portfolio Entry

## Title

NFC Access Pass System with Role-Based Staff Console

## Short description

Built a full-stack NFC access-control demo: a FastAPI service decides at the gate whether a card may pass, stores every attempt, and a Next.js console lets staff manage people and cards and read the log. A phone running Chrome on Android reads real NFC cards over Web NFC and acts as the gate reader, showing a full-screen allow or deny with a haptic buzz.

Staff sign in with a login and password. Admins get the whole console; guards get only the log and the scanner. The whole interface is available in English, Russian and Kazakh, as a dark gate console that leads with the last pass and a 24-hour chart.

## Key capabilities

- `POST /scan` decides allow or deny by card UID and records the attempt, unknown cards included
- Role-based access (admin, guard, student) enforced on the server for every request
- scrypt password hashing and HMAC-signed, expiring session tokens, standard library only
- Login throttling, constant-time credential rejection, and parameterised queries
- Access log with filters by result, gate and date, live refresh, and CSV export safe against spreadsheet formula injection
- Web NFC scanner with vibration, session history, and a manual UID fallback on unsupported devices
- Three-language UI (EN / RU / KZ) typed against one dictionary so a missing key fails the build
- PostgreSQL or SQLite, Alembic migrations, Swagger docs
- 48 backend tests on an in-memory database, plus lint and build in CI

## Suggested screenshots

The README includes the overview, the cards page, the sign-in page, the mobile scanner in allow and deny states, and the Kazakh log on a phone.

## Suggested skills

Python, FastAPI, SQLAlchemy, PostgreSQL, Next.js, React, TypeScript, REST API, authentication, Web NFC, internationalization
