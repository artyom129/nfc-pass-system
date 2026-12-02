import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import config
from app.db import get_db
from app.deps import current_user
from app.models import User
from app.ratelimit import RateLimiter
from app.schemas import LoginRequest, LoginResponse, PasswordChange, UserOut
from app.security import create_token, hash_password, verify_password

log = logging.getLogger("app.auth")

router = APIRouter(prefix="/auth", tags=["auth"])

# Every attempt counts per client IP, to slow one machine guessing many passwords.
_login_limiter = RateLimiter(max_hits=config.LOGIN_MAX_PER_IP, window_seconds=config.LOGIN_IP_WINDOW_SECONDS)
# Failed attempts count per account, so guessing one password from many IPs is slowed too.
_account_limiter = RateLimiter(
    max_hits=config.LOGIN_MAX_FAILS_PER_ACCOUNT, window_seconds=config.LOGIN_ACCOUNT_WINDOW_SECONDS
)

_TOO_MANY = "too many login attempts; wait and try again"


def client_ip(request: Request) -> str:
    # Behind a reverse proxy run uvicorn with --proxy-headers --forwarded-allow-ips=<proxy ip>
    # so this is the real client address, not the proxy's.
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    ip = client_ip(request)
    account = body.login.strip().lower()
    if not _login_limiter.check(ip) or _account_limiter.is_blocked(account):
        log.warning("login throttled ip=%s login=%r", ip, account)
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=_TOO_MANY, headers={"Retry-After": "60"})

    user = db.scalar(select(User).where(User.login == account))
    # verify_password runs even for unknown logins, so timing doesn't reveal which logins exist.
    if not verify_password(body.password, user.password_hash if user else None) or user is None:
        _account_limiter.check(account)
        log.warning("login failed ip=%s login=%r", ip, account)
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="wrong login or password")

    _login_limiter.reset(ip)
    _account_limiter.reset(account)
    log.info("login ok ip=%s user_id=%s", ip, user.id)
    token, exp = create_token(user.id, user.token_version)
    return LoginResponse(
        token=token,
        expires_at=datetime.fromtimestamp(exp, tz=timezone.utc),
        user=UserOut.model_validate(user),
    )


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(user: User = Depends(current_user), db: Session = Depends(get_db)) -> Response:
    """Ends every session of this user (tokens are stateless, so all are revoked at once)."""
    user.token_version += 1
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/password", response_model=LoginResponse)
def change_password(
    body: PasswordChange,
    request: Request,
    user: User = Depends(current_user),
    db: Session = Depends(get_db),
) -> LoginResponse:
    """Changes the signed-in user's password, revokes their other sessions, returns a new token."""
    if _account_limiter.is_blocked(user.login or ""):
        raise HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, detail=_TOO_MANY, headers={"Retry-After": "60"})
    if not verify_password(body.current_password, user.password_hash):
        _account_limiter.check(user.login or "")
        raise HTTPException(status.HTTP_400_BAD_REQUEST, detail="current password is wrong")
    if body.new_password.lower() == (user.login or "").lower():
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, detail="password must differ from the login")

    user.password_hash = hash_password(body.new_password)
    user.token_version += 1
    db.commit()
    log.info("password changed ip=%s user_id=%s", client_ip(request), user.id)
    token, exp = create_token(user.id, user.token_version)
    return LoginResponse(
        token=token,
        expires_at=datetime.fromtimestamp(exp, tz=timezone.utc),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> User:
    return user
