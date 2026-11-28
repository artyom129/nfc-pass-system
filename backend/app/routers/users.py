from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.db import get_db
from app.deps import require_role
from app.models import Role, User
from app.schemas import UserCreate, UserOut
from app.security import hash_password

router = APIRouter(prefix="/users", tags=["users"], dependencies=[Depends(require_role(Role.admin))])


@router.get("", response_model=list[UserOut])
def list_users(db: Session = Depends(get_db)) -> list[User]:
    return list(db.scalars(select(User).order_by(User.id)))


@router.post("", response_model=UserOut, status_code=status.HTTP_201_CREATED)
def create_user(body: UserCreate, db: Session = Depends(get_db)) -> User:
    if body.login and db.scalar(select(User.id).where(User.login == body.login)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="login is already taken")
    user = User(
        name=body.name,
        role=body.role,
        login=body.login,
        password_hash=hash_password(body.password) if body.password else None,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError:  # concurrent insert of the same login
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail="login is already taken")
    return user
