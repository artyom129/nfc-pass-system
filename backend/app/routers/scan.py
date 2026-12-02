from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app import config
from app.deps import require_role
from app.models import AccessEvent, Card, CardStatus, Decision, Reason, Role, User
from app.ratelimit import RateLimiter
from app.schemas import ScanRequest, ScanResult

# The phone scanner is operated by a signed-in guard (or admin).
router = APIRouter(tags=["scan"])

# Caps scans per signed-in user, so a stolen or buggy session can't flood the log
# or enumerate card UIDs at speed.
_scan_limiter = RateLimiter(max_hits=config.SCAN_MAX_PER_MINUTE, window_seconds=60)


@router.post("/scan", response_model=ScanResult)
def scan(
    body: ScanRequest,
    user: User = Depends(require_role(Role.admin, Role.guard)),
    db: Session = Depends(get_db),
) -> ScanResult:
    """Decides whether a card may pass and always records the attempt."""
    if not _scan_limiter.check(str(user.id)):
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS, detail="too many scans; slow down", headers={"Retry-After": "60"}
        )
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
