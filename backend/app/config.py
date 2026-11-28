"""Runtime settings, read from environment variables."""

import os
import secrets
import warnings

DATABASE_URL: str = os.environ.get("DATABASE_URL", "sqlite:///./nfc_pass.db")
CORS_ORIGINS: list[str] = [
    origin.strip()
    for origin in os.environ.get("CORS_ORIGINS", "http://localhost:3000").split(",")
    if origin.strip()
]

# Signs session tokens. Without it a random key is generated, so every restart
# signs everyone out — fine for development, never for production.
SECRET_KEY: str = os.environ.get("SECRET_KEY", "")
if not SECRET_KEY:
    SECRET_KEY = secrets.token_urlsafe(32)
    warnings.warn("SECRET_KEY is not set; using a random key (sessions end on restart).", stacklevel=1)

TOKEN_TTL_HOURS: int = int(os.environ.get("TOKEN_TTL_HOURS", "12"))
