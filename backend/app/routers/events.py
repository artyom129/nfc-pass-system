import csv
import io
from dataclasses import dataclass
from datetime import datetime

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import ColumnElement, func, select
from sqlalchemy.orm import Session, joinedload

from app.db import get_db
from app.deps import require_role
from app.models import AccessEvent, Card, Decision, Role
from app.schemas import EventOut, EventPage

router = APIRouter(
    prefix="/events",
    tags=["events"],
    dependencies=[Depends(require_role(Role.admin, Role.guard))],
)

EXPORT_LIMIT = 50_000

# Spreadsheet apps treat a cell starting with any of these as a formula. A name or gate
# label is attacker-controlled (a guard picks reader_id freely), so a value like
# `=cmd|'/c calc'!A1` would run when an admin opens the export. Prefix such cells with a
# single quote so the spreadsheet shows them as plain text (OWASP CSV-injection guidance).
_FORMULA_TRIGGERS = ("=", "+", "-", "@", "\t", "\r")


def _csv_safe(value: str) -> str:
    return "'" + value if value and value[0] in _FORMULA_TRIGGERS else value


@dataclass
class EventFilters:
    reader_id: str | None = Query(default=None, max_length=64)
    decision: Decision | None = None
    date_from: datetime | None = Query(default=None, description="Inclusive, ISO 8601")
    date_to: datetime | None = Query(default=None, description="Exclusive, ISO 8601")

    def clauses(self) -> list[ColumnElement[bool]]:
        out: list[ColumnElement[bool]] = []
        if self.reader_id:
            out.append(AccessEvent.reader_id == self.reader_id)
        if self.decision:
            out.append(AccessEvent.decision == self.decision)
        if self.date_from:
            out.append(AccessEvent.created_at >= self.date_from)
        if self.date_to:
            out.append(AccessEvent.created_at < self.date_to)
        return out


def _query(filters: EventFilters):
    return (
        select(AccessEvent)
        .options(joinedload(AccessEvent.card).joinedload(Card.user))
        .where(*filters.clauses())
        .order_by(AccessEvent.created_at.desc(), AccessEvent.id.desc())
    )


def _out(event: AccessEvent) -> EventOut:
    return EventOut(
        id=event.id,
        card_id=event.card_id,
        user_name=event.card.user.name if event.card else None,
        uid=event.uid,
        reader_id=event.reader_id,
        decision=event.decision,
        reason=event.reason,
        created_at=event.created_at,
    )


@router.get("/readers", response_model=list[str])
def list_readers(db: Session = Depends(get_db)) -> list[str]:
    """Every reader (gate) that has reported at least one scan, for filter dropdowns."""
    return list(db.scalars(select(AccessEvent.reader_id).distinct().order_by(AccessEvent.reader_id)))


@router.get("/export.csv", response_class=Response)
def export_events(filters: EventFilters = Depends(), db: Session = Depends(get_db)) -> Response:
    """The filtered log as CSV (UTF-8 with BOM so Excel opens Cyrillic names correctly).

    Built in full while the DB session is open; capped at EXPORT_LIMIT newest rows.
    """
    buf = io.StringIO()
    writer = csv.writer(buf)
    writer.writerow(["time_utc", "gate", "uid", "person", "decision", "reason"])
    for e in db.scalars(_query(filters).limit(EXPORT_LIMIT)):
        writer.writerow([
            e.created_at.isoformat(),
            _csv_safe(e.reader_id),
            e.uid,  # hex only, cannot start with a formula trigger
            _csv_safe(e.card.user.name if e.card else ""),
            e.decision.value,
            e.reason.value,
        ])
    return Response(
        content="﻿" + buf.getvalue(),
        media_type="text/csv; charset=utf-8",
        headers={
            "Content-Disposition": 'attachment; filename="access-log.csv"',
            "X-Content-Type-Options": "nosniff",
        },
    )


@router.get("", response_model=EventPage)
def list_events(
    filters: EventFilters = Depends(),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: Session = Depends(get_db),
) -> EventPage:
    total = db.scalar(select(func.count()).select_from(AccessEvent).where(*filters.clauses())) or 0
    events = db.scalars(_query(filters).limit(limit).offset(offset))
    return EventPage(items=[_out(e) for e in events], total=total, limit=limit, offset=offset)
