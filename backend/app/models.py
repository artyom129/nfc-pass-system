import enum
from datetime import datetime

from sqlalchemy import Enum, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db import Base, UTCDateTime, utcnow


class Role(str, enum.Enum):
    student = "student"
    guard = "guard"
    admin = "admin"


class CardStatus(str, enum.Enum):
    active = "active"
    blocked = "blocked"


class Decision(str, enum.Enum):
    allow = "allow"
    deny = "deny"


class Reason(str, enum.Enum):
    ok = "ok"
    unknown_card = "unknown_card"
    blocked = "blocked"
    # Same card allowed at the same gate moments ago: handed back over the turnstile.
    passback = "passback"
    # Same card allowed at another gate moments ago: two copies of the UID in use.
    suspect_clone = "suspect_clone"


def _enum(cls: type[enum.Enum], name: str) -> Enum:
    # Stored as VARCHAR + CHECK so the schema is identical on SQLite and PostgreSQL.
    return Enum(cls, name=name, native_enum=False, length=16, create_constraint=True)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[Role] = mapped_column(_enum(Role, "user_role"))
    # Only staff who sign in to the console have these; students just carry cards.
    login: Mapped[str | None] = mapped_column(String(64), unique=True, index=True)
    password_hash: Mapped[str | None] = mapped_column(String(255))
    # Part of every session token; bumping it revokes all of this user's sessions.
    token_version: Mapped[int] = mapped_column(Integer, default=0, server_default="0")

    cards: Mapped[list["Card"]] = relationship(back_populates="user")


class Card(Base):
    __tablename__ = "cards"

    id: Mapped[int] = mapped_column(primary_key=True)
    uid: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    status: Mapped[CardStatus] = mapped_column(
        _enum(CardStatus, "card_status"), default=CardStatus.active
    )
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow)

    user: Mapped[User] = relationship(back_populates="cards")


class AccessEvent(Base):
    __tablename__ = "access_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    card_id: Mapped[int | None] = mapped_column(ForeignKey("cards.id"), index=True)
    uid: Mapped[str] = mapped_column(String(20), index=True)
    reader_id: Mapped[str] = mapped_column(String(64), index=True)
    decision: Mapped[Decision] = mapped_column(_enum(Decision, "event_decision"))
    reason: Mapped[Reason] = mapped_column(_enum(Reason, "event_reason"))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime(), default=utcnow, index=True)

    card: Mapped[Card | None] = relationship()
