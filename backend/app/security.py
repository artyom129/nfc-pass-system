"""Password hashing and signed session tokens, using only the standard library.

Passwords: scrypt with a random 16-byte salt, stored as
`scrypt$<n>$<r>$<p>$<salt b64>$<hash b64>`.

Tokens: `<payload b64url>.<signature b64url>`, where the payload is JSON
`{"sub": user_id, "exp": unix_seconds}` and the signature is HMAC-SHA256
over the encoded payload with SECRET_KEY. The role is NOT in the token;
it is read from the database on every request, so demoting or deleting a
user takes effect immediately.
"""

import base64
import hashlib
import hmac
import json
import secrets
import time

from app import config

_N, _R, _P = 2**14, 8, 1


def _b64e(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def _b64d(text: str) -> bytes:
    return base64.urlsafe_b64decode(text + "=" * (-len(text) % 4))


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=_N, r=_R, p=_P, dklen=32)
    return f"scrypt${_N}${_R}${_P}${_b64e(salt)}${_b64e(digest)}"


def verify_password(password: str, stored: str | None) -> bool:
    if not stored:
        # Still spend the hashing time so unknown logins aren't faster to reject.
        hashlib.scrypt(password.encode(), salt=b"0" * 16, n=_N, r=_R, p=_P, dklen=32)
        return False
    try:
        scheme, n, r, p, salt, digest = stored.split("$")
        if scheme != "scrypt":
            return False
        actual = hashlib.scrypt(
            password.encode(), salt=_b64d(salt), n=int(n), r=int(r), p=int(p), dklen=len(_b64d(digest))
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, _b64d(digest))


def _sign(payload: str) -> str:
    return _b64e(hmac.new(config.SECRET_KEY.encode(), payload.encode(), hashlib.sha256).digest())


def create_token(user_id: int, ttl_seconds: int | None = None) -> tuple[str, int]:
    ttl = ttl_seconds if ttl_seconds is not None else config.TOKEN_TTL_HOURS * 3600
    exp = int(time.time()) + ttl
    payload = _b64e(json.dumps({"sub": user_id, "exp": exp}, separators=(",", ":")).encode())
    return f"{payload}.{_sign(payload)}", exp


def read_token(token: str) -> int | None:
    """Returns the user id for a valid, unexpired token, otherwise None."""
    try:
        payload, signature = token.split(".")
    except ValueError:
        return None
    if not hmac.compare_digest(signature, _sign(payload)):
        return None
    try:
        data = json.loads(_b64d(payload))
        if int(data["exp"]) < time.time():
            return None
        return int(data["sub"])
    except (ValueError, KeyError, TypeError):
        return None
