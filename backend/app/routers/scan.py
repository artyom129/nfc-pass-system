import logging
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db, utcnow
from app import config
from app.deps import require_role
from app.models import AccessEvent, Card, CardStatus, Decision, Reason, Role, User
from app.ratelimit import RateLimiter
from app.schemas import ScanRequest, ScanResult

log = logging.getLogger("app.scan")

# The phone scanner is operated by a signed-in guard (or admin).
router = APIRouter(tags=["scan"])

# Caps scans per signed-in user, so a stolen or buggy session can't flood the log
# or enumerate card UIDs at speed.
_scan_limiter = RateLimiter(max_hits=config.SCAN_MAX_PER_MINUTE, window_seconds=60)


def _recent_pass_verdict(db: Session, card: Card, reader_id: str) -> Reason | None:
    """Anti-passback and clone detection, from the card's last allowed pass.

    A plain NFC UID is trivial to copy onto a "magic" card, so the UID alone can't prove
    the card is genuine. What we can catch is the copy being *used*: the same UID passing
    at two gates closer in time than a person can walk, or being handed back through the
    turnstile to a second person at the same gate.
    """
    window = max(config.PASSBACK_SECONDS, config.CLONE_WINDOW_SECONDS)
    if window <= 0:
        return None
    now = utcnow()
    last = db.scalar(
        select(AccessEvent)
        .where(
            AccessEvent.card_id == card.id,
            AccessEvent.decision == Decision.allow,
            AccessEvent.created_at >= now - timedelta(seconds=window),
        )
        .order_by(AccessEvent.created_at.desc(), AccessEvent.id.desc())
        .limit(1)
    )
    if last is None:
        return None
    age = (now - last.created_at).total_seconds()
    if last.reader_id == reader_id:
        return Reason.passback if age < config.PASSBACK_SECONDS else None
    return Reason.suspect_clone if age < config.CLONE_WINDOW_SECONDS else None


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
    # Row lock (PostgreSQL) so two simultaneous taps of one card are decided one after the other.
    card = db.scalar(
        select(Card).options(joinedload(Card.user)).where(Card.uid == body.uid).with_for_update(of=Card)
    )

    if card is None:
        decision, reason = Decision.deny, Reason.unknown_card
    elif card.status is CardStatus.blocked:
        decision, reason = Decision.deny, Reason.blocked
    elif (verdict := _recent_pass_verdict(db, card, body.reader_id)) is not None:
        decision, reason = Decision.deny, verdict
        log.warning("card %s refused at %s: %s (user=%s)", card.uid, body.reader_id, verdict.value, user.id)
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
