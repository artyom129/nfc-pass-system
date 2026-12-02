from collections.abc import Callable

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy.orm import Session

from app.db import get_db
from app.models import Role, User
from app.security import read_token

_bearer = HTTPBearer(auto_error=False)


def current_user(
    creds: HTTPAuthorizationCredentials | None = Depends(_bearer),
    db: Session = Depends(get_db),
) -> User:
    claims = read_token(creds.credentials) if creds else None
    user = db.get(User, claims.user_id) if claims is not None else None
    if user is None or user.login is None or user.password_hash is None or user.token_version != claims.version:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="not signed in or session expired",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return user


def require_role(*allowed: Role) -> Callable[..., User]:
    """Lets the request through only for a signed-in user whose current role is allowed."""

    def dependency(user: User = Depends(current_user)) -> User:
        if user.role not in allowed:
            raise HTTPException(status.HTTP_403_FORBIDDEN, detail="your role cannot do this")
        return user

    return dependency
