from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Path, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app.deps import require_role
from app.models import Card, Role, User
from app.schemas import CardCreate, CardOut, CardStatusUpdate

router = APIRouter(prefix="/cards", tags=["cards"], dependencies=[Depends(require_role(Role.admin))])


def _out(card: Card) -> CardOut:
    return CardOut(
        id=card.id,
        uid=card.uid,
        user_id=card.user_id,
        user_name=card.user.name,
        status=card.status,
        created_at=card.created_at,
    )


@router.get("", response_model=list[CardOut])
def list_cards(db: Session = Depends(get_db)) -> list[CardOut]:
    cards = db.scalars(select(Card).options(joinedload(Card.user)).order_by(Card.id))
    return [_out(c) for c in cards]


@router.post("", response_model=CardOut, status_code=status.HTTP_201_CREATED)
def create_card(body: CardCreate, db: Session = Depends(get_db)) -> CardOut:
    user = db.get(User, body.user_id)
    if user is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="user not found")
    if db.scalar(select(Card.id).where(Card.uid == body.uid)) is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, detail="card with this uid already exists")

    card = Card(uid=body.uid, user=user)
    db.add(card)
    try:
        db.commit()
    except IntegrityError:  # concurrent insert of the same uid
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, detail="card with this uid already exists")
    return _out(card)


@router.patch("/{card_id}", response_model=CardOut)
def update_card_status(card_id: Annotated[int, Path(gt=0, le=2**31 - 1)], body: CardStatusUpdate, db: Session = Depends(get_db)) -> CardOut:
    card = db.get(Card, card_id, options=[joinedload(Card.user)])
    if card is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, detail="card not found")
    card.status = body.status
    db.commit()
    return _out(card)
