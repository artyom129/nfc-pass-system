from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import current_user
from app.models import User
from app.ratelimit import RateLimiter
from app.schemas import LoginRequest, LoginResponse, UserOut
from app.security import create_token, verify_password

router = APIRouter(prefix="/auth", tags=["auth"])

# At most 10 login attempts per client IP per minute, to slow password guessing.
_login_limiter = RateLimiter(max_hits=10, window_seconds=60)


@router.post("/login", response_model=LoginResponse)
def login(body: LoginRequest, request: Request, db: Session = Depends(get_db)) -> LoginResponse:
    client_ip = request.client.host if request.client else "unknown"
    if not _login_limiter.check(client_ip):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            detail="too many login attempts; wait a minute and try again",
        )

    user = db.scalar(select(User).where(User.login == body.login.strip().lower()))
    # verify_password runs even for unknown logins, so timing doesn't reveal which logins exist.
    if not verify_password(body.password, user.password_hash if user else None) or user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, detail="wrong login or password")

    _login_limiter.reset(client_ip)  # a success clears the counter for this IP
    token, exp = create_token(user.id)
    return LoginResponse(
        token=token,
        expires_at=datetime.fromtimestamp(exp, tz=timezone.utc),
        user=UserOut.model_validate(user),
    )


@router.get("/me", response_model=UserOut)
def me(user: User = Depends(current_user)) -> User:
    return user
