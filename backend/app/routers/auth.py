import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import config
from app.db import get_db
from app.deps import current_claims, current_user
from app.models import User
from app.ratelimit import RateLimiter
from app.schemas import LoginRequest, LoginResponse, PasswordChange, SessionInfo, UserOut
from app.security import TokenClaims, create_token, csrf_token, hash_password, verify_password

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


def _set_cookie(response: Response, token: str, exp: int) -> None:
    response.set_cookie(
        config.COOKIE_NAME,
        token,
        max_age=max(0, exp - int(datetime.now(timezone.utc).timestamp())),
        path="/",
        httponly=True,  # page scripts (and any injected XSS) can't read the session
        secure=config.COOKIE_SECURE,
        samesite=config.COOKIE_SAMESITE,  # type: ignore[arg-type]
    )


def _clear_cookie(response: Response) -> None:
    response.delete_cookie(
        config.COOKIE_NAME, path="/", httponly=True, secure=config.COOKIE_SECURE,
        samesite=config.COOKIE_SAMESITE,  # type: ignore[arg-type]
    )


def _issue(user: User, response: Response, mode: str) -> LoginResponse:
    token, exp = create_token(user.id, user.token_version)
    expires_at = datetime.fromtimestamp(exp, tz=timezone.utc)
    out = UserOut.model_validate(user)
    if mode == "bearer":
        return LoginResponse(token=token, expires_at=expires_at, user=out)
    _set_cookie(response, token, exp)
    return LoginResponse(csrf_token=csrf_token(token), expires_at=expires_at, user=out)


@router.post("/login", response_model=LoginResponse, response_model_exclude_none=True)
def login(body: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)) -> LoginResponse:
    ip = client_ip(request)
    account = body.login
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
    log.info("login ok ip=%s user_id=%s mode=%s", ip, user.id, body.session)
    return _issue(user, response, body.session)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(user: User = Depends(current_user), db: Session = Depends(get_db)) -> Response:
    """Ends every session of this user (tokens are stateless, so all are revoked at once)."""
    user.token_version += 1
    db.commit()
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_cookie(response)
    return response


@router.get("/session", response_model=SessionInfo)
def session(
    request: Request,
    claims_and_token: tuple[TokenClaims, str] = Depends(current_claims),
    user: User = Depends(current_user),
) -> SessionInfo:
    """The console calls this on load: who is signed in, and the CSRF token for this session."""
    claims, token = claims_and_token
    from_cookie = request.cookies.get(config.COOKIE_NAME) == token
    return SessionInfo(
        user=UserOut.model_validate(user),
        csrf_token=csrf_token(token) if from_cookie else None,
        expires_at=datetime.fromtimestamp(claims.expires, tz=timezone.utc),
    )


@router.post("/password", response_model=LoginResponse, response_model_exclude_none=True)
def change_password(
    body: PasswordChange,
    request: Request,
    response: Response,
    claims_and_token: tuple[TokenClaims, str] = Depends(current_claims),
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
    _, token = claims_and_token
    mode = "cookie" if request.cookies.get(config.COOKIE_NAME) == token else "bearer"
    return _issue(user, response, mode)


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> User:
    return user
