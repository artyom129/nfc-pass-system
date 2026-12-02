from collections.abc import Callable

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app import config
from app.db import get_db
from app.models import Role, User
from app.security import TokenClaims, check_csrf, read_token

_bearer = HTTPBearer(auto_error=False)
SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
CSRF_HEADER = "X-CSRF-Token"


def _unauthorized() -> HTTPException:
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="not signed in or session expired",
        headers={"WWW-Authenticate": "Bearer"},
    )


def session_token(request: Request, creds: HTTPAuthorizationCredentials | None) -> tuple[str | None, bool]:
    """Returns (token, came_from_cookie). An Authorization header wins over the cookie."""
    if creds is not None:
        return creds.credentials, False
    return request.cookies.get(config.COOKIE_NAME), True


def current_claims(
    request: Request,
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
) -> tuple[TokenClaims, str]:
    token, from_cookie = session_token(request, creds)
    claims = read_token(token) if token else None
    if claims is None or token is None:
        raise _unauthorized()
    # Browsers attach cookies to cross-site requests on their own; a bearer header they never
    # add by themselves. So only cookie sessions need the CSRF check on state-changing calls.
    if from_cookie and request.method not in SAFE_METHODS and not check_csrf(token, request.headers.get(CSRF_HEADER)):
        raise HTTPException(status.HTTP_403_FORBIDDEN, detail="missing or invalid CSRF token")
    return claims, token


def current_user(
    claims_and_token: tuple[TokenClaims, str] = Depends(current_claims),
    db: Session = Depends(get_db),
) -> User:
    claims, _ = claims_and_token
    user = db.get(User, claims.user_id)
    if (
        user is None
        or user.login is None
        or user.password_hash is None
        or user.token_version != claims.version
    ):
        raise _unauthorized()
    return user


def require_role(*allowed: Role) -> Callable[..., User]:
    """Lets the request through only for a signed-in user whose current role is allowed."""

    def dependency(user: User = Depends(current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail="your role cannot do this")
        return user

    return dependency
