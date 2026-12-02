"""Runtime settings, read from environment variables."""

import os
import secrets
import warnings


def _flag(name: str, default: bool) -> bool:
    raw = os.environ.get(name)
    if raw is None or raw.strip() == "":
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _list(name: str, default: str = "") -> list[str]:
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


# `production` turns on the strict checks below; anything else is development.
APP_ENV: str = os.environ.get("APP_ENV", "development").strip().lower()
IS_PRODUCTION: bool = APP_ENV == "production"

DATABASE_URL: str = os.environ.get("DATABASE_URL", "sqlite:///./nfc_pass.db")
CORS_ORIGINS: list[str] = _list("CORS_ORIGINS", "http://localhost:3000")

# Host headers the API answers to, e.g. `api.example.com`. Empty = any host (dev only).
ALLOWED_HOSTS: list[str] = _list("ALLOWED_HOSTS")

# Swagger UI and /openapi.json. On by default in development, off in production.
ENABLE_DOCS: bool = _flag("ENABLE_DOCS", default=not IS_PRODUCTION)

# Sends Strict-Transport-Security. Turn on only when the API is served over HTTPS.
ENABLE_HSTS: bool = _flag("ENABLE_HSTS", default=IS_PRODUCTION)

# Requests with a larger body are rejected with 413. The API only takes small JSON.
MAX_BODY_BYTES: int = int(os.environ.get("MAX_BODY_BYTES", str(16 * 1024)))

# Signs session tokens. Without it a random key is generated, so every restart
# signs everyone out — fine for development, never for production.
SECRET_KEY: str = os.environ.get("SECRET_KEY", "")
MIN_SECRET_KEY_LENGTH = 32

TOKEN_TTL_HOURS: int = int(os.environ.get("TOKEN_TTL_HOURS", "12"))

# Login throttling: per client IP (all attempts) and per account (failed attempts only).
LOGIN_MAX_PER_IP: int = int(os.environ.get("LOGIN_MAX_PER_IP", "10"))
LOGIN_IP_WINDOW_SECONDS: int = int(os.environ.get("LOGIN_IP_WINDOW_SECONDS", "60"))
LOGIN_MAX_FAILS_PER_ACCOUNT: int = int(os.environ.get("LOGIN_MAX_FAILS_PER_ACCOUNT", "5"))
LOGIN_ACCOUNT_WINDOW_SECONDS: int = int(os.environ.get("LOGIN_ACCOUNT_WINDOW_SECONDS", "900"))

# Browser sessions live in an HttpOnly cookie. Secure = HTTPS only (default on in production).
COOKIE_NAME: str = os.environ.get("COOKIE_NAME", "nfc_session")
COOKIE_SECURE: bool = _flag("COOKIE_SECURE", default=IS_PRODUCTION)
# `strict` needs the console and the API on the same site (e.g. app.x.com + api.x.com).
COOKIE_SAMESITE: str = os.environ.get("COOKIE_SAMESITE", "strict").strip().lower()

# Anti-passback: an allowed card is refused again at the same gate for this many seconds
# (stops passing the card back over the turnstile to a friend).
PASSBACK_SECONDS: int = int(os.environ.get("PASSBACK_SECONDS", "10"))
# Clone / card-sharing check: an allowed card is refused at a *different* gate within this
# many seconds — one person can't be in two places, so two copies of the UID are in use.
CLONE_WINDOW_SECONDS: int = int(os.environ.get("CLONE_WINDOW_SECONDS", "60"))

# Scans per signed-in user per minute; far above what a real gate sees.
SCAN_MAX_PER_MINUTE: int = int(os.environ.get("SCAN_MAX_PER_MINUTE", "120"))


def _validate() -> None:
    global SECRET_KEY
    if IS_PRODUCTION:
        problems = []
        if len(SECRET_KEY) < MIN_SECRET_KEY_LENGTH:
            problems.append(f"SECRET_KEY must be set and at least {MIN_SECRET_KEY_LENGTH} characters")
        if "*" in CORS_ORIGINS:
            problems.append("CORS_ORIGINS must list exact origins, not '*'")
        if not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
            problems.append("ALLOWED_HOSTS must list the API host names")
        if not COOKIE_SECURE:
            problems.append("COOKIE_SECURE must be on (serve the API over HTTPS)")
        if TOKEN_TTL_HOURS < 1 or TOKEN_TTL_HOURS > 24 * 7:
            problems.append("TOKEN_TTL_HOURS must be between 1 and 168")
        if problems:
            raise RuntimeError("Unsafe production config: " + "; ".join(problems))
    if COOKIE_SAMESITE not in {"strict", "lax", "none"}:
        raise RuntimeError("COOKIE_SAMESITE must be strict, lax or none")
    if COOKIE_SAMESITE == "none" and not COOKIE_SECURE:
        raise RuntimeError("COOKIE_SAMESITE=none requires COOKIE_SECURE=true")
    if not SECRET_KEY:
        SECRET_KEY = secrets.token_urlsafe(32)
        warnings.warn("SECRET_KEY is not set; using a random key (sessions end on restart).", stacklevel=2)
    elif len(SECRET_KEY) < MIN_SECRET_KEY_LENGTH:
        warnings.warn(f"SECRET_KEY is shorter than {MIN_SECRET_KEY_LENGTH} characters.", stacklevel=2)


_validate()
