"""Password hashing and signed session tokens, using only the standard library.

Passwords: scrypt with a random 16-byte salt, stored as
`scrypt$<n>$<r>$<p>$<salt b64>$<hash b64>`.

Tokens: `<payload b64url>.<signature b64url>`, where the payload is JSON
`{"typ": "session", "sub": user_id, "ver": token_version, "iat": .., "exp": ..}`
and the signature is HMAC-SHA256 over the encoded payload with a key derived
from SECRET_KEY. The role is NOT in the token; it is read from the database on
every request, so demoting or deleting a user takes effect immediately.
`ver` must match `users.token_version`: bumping it (sign-out, password change)
revokes every token issued before.
"""

import base64
import hashlib
import hmac
import json
import secrets
import time
from typing import NamedTuple

from app import config

_N, _R, _P = 2**14, 8, 1
# Bounds on parameters read back from stored hashes, so a tampered row can't make
# verification burn unbounded CPU/memory.
_MAX_N, _MAX_R, _MAX_P = 2**17, 16, 4
_MAX_TOKEN_LENGTH = 512
_TOKEN_TYPE = "session"


class TokenClaims(NamedTuple):
    user_id: int
    version: int
    expires: int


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
        n_i, r_i, p_i = int(n), int(r), int(p)
        if scheme != "scrypt" or not (0 < n_i <= _MAX_N and 0 < r_i <= _MAX_R and 0 < p_i <= _MAX_P):
            return False
        actual = hashlib.scrypt(
            password.encode(), salt=_b64d(salt), n=n_i, r=r_i, p=p_i, dklen=len(_b64d(digest))
        )
    except (ValueError, TypeError):
        return False
    return hmac.compare_digest(actual, _b64d(digest))


def _token_key() -> bytes:
    # Derived per purpose, so the raw SECRET_KEY is never used directly as an HMAC key.
    return hashlib.sha256(b"nfc-pass/session-token/v1|" + config.SECRET_KEY.encode()).digest()


def _sign(payload: str) -> str:
    return _b64e(hmac.new(_token_key(), payload.encode(), hashlib.sha256).digest())


def create_token(user_id: int, version: int = 0, ttl_seconds: int | None = None) -> tuple[str, int]:
    ttl = ttl_seconds if ttl_seconds is not None else config.TOKEN_TTL_HOURS * 3600
    now = int(time.time())
    exp = now + ttl
    claims = {"typ": _TOKEN_TYPE, "sub": user_id, "ver": version, "iat": now, "exp": exp}
    payload = _b64e(json.dumps(claims, separators=(",", ":")).encode())
    return f"{payload}.{_sign(payload)}", exp


def read_token(token: str) -> TokenClaims | None:
    """Returns the claims of a valid, unexpired session token, otherwise None."""
    if not token or len(token) > _MAX_TOKEN_LENGTH:
        return None
    try:
        payload, signature = token.split(".")
    except ValueError:
        return None
    if not hmac.compare_digest(signature.encode(), _sign(payload).encode()):
        return None
    try:
        data = json.loads(_b64d(payload))
        if data["typ"] != _TOKEN_TYPE:
            return None
        now = time.time()
        if int(data["exp"]) < now or int(data["iat"]) > now + 60:
            return None
        return TokenClaims(user_id=int(data["sub"]), version=int(data["ver"]), expires=int(data["exp"]))
    except (ValueError, KeyError, TypeError):
        return None


def _csrf_key() -> bytes:
    return hashlib.sha256(b"nfc-pass/csrf/v1|" + config.SECRET_KEY.encode()).digest()


def csrf_token(session_token: str) -> str:
    """CSRF token bound to one session token (stateless, signed-double-submit style).

    The browser can't read the HttpOnly session cookie, so a page on another site
    can't compute this value; only our console gets it from the API in a JSON body.
    """
    return _b64e(hmac.new(_csrf_key(), session_token.encode(), hashlib.sha256).digest())


def check_csrf(session_token: str, presented: str | None) -> bool:
    if not presented or len(presented) > 128:
        return False
    return hmac.compare_digest(presented.encode(), csrf_token(session_token).encode())
