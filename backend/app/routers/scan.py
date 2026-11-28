from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app.deps import require_role
from app.models import AccessEvent, Card, CardStatus, Decision, Reason, Role
from app.schemas import ScanRequest, ScanResult

# The phone scanner is operated by a signed-in guard (or admin).
router = APIRouter(tags=["scan"], dependencies=[Depends(require_role(Role.admin, Role.guard))])


@router.post("/scan", response_model=ScanResult)
def scan(body: ScanRequest, db: Session = Depends(get_db)) -> ScanResult:
    """Decides whether a card may pass and always records the attempt."""
    card = db.scalar(select(Card).options(joinedload(Card.user)).where(Card.uid == body.uid))

    if card is None:
        decision, reason = Decision.deny, Reason.unknown_card
    elif card.status is CardStatus.blocked:
        decision, reason = Decision.deny, Reason.blocked
    else:
        decision, reason = Decision.allow, Reason.ok

    event = AccessEvent(
        card_id=card.id if card else None,
        uid=body.uid,
        reader_id=body.reader_id,
        decision=decision,
        reason=reason,
    )
    db.add(event)
    db.commit()

    return ScanResult(
        decision=decision,
        reason=reason,
        event_id=event.id,
        card_id=card.id if card else None,
        user_name=card.user.name if card else None,
    )
