"""Adds demo people, cards and a few gate passes. Run after migrations: `python -m app.seed`."""

from datetime import timedelta

from sqlalchemy import select

from app.db import SessionLocal, utcnow
from app.models import AccessEvent, Card, CardStatus, Decision, Reason, Role, User
from app.security import hash_password

DEMO_CARD_UID = "04A1B2C3D4E5F6"


def main() -> None:
    with SessionLocal() as db:
        if db.scalar(select(User.id).limit(1)) is not None:
            print("Database already has users, skipping seed.")
            return

        # Demo credentials — documented in the README; change them for anything real.
        admin = User(name="Dana Admin", role=Role.admin, login="admin", password_hash=hash_password("admin12345"))
        guard = User(name="Serik Guard", role=Role.guard, login="guard", password_hash=hash_password("guard12345"))
        aigerim = User(name="Aigerim Nurlanova", role=Role.student)
        ivan = User(name="Ivan Petrov", role=Role.student)
        maria = User(name="Maria Sokolova", role=Role.student)

        c1 = Card(uid=DEMO_CARD_UID, user=aigerim)
        c2 = Card(uid="045C19AA723E80", user=ivan)
        c3 = Card(uid="7A3F0C11", user=maria, status=CardStatus.blocked)
        c4 = Card(uid="04D2E97B1A6C80", user=guard)
        db.add_all([admin, guard, aigerim, ivan, maria, c1, c2, c3, c4])
        db.flush()

        now = utcnow()
        passes = [
            (c1, "main-gate", 95),
            (c2, "main-gate", 80),
            (c3, "main-gate", 64),
            (None, "library", 41),
            (c4, "main-gate", 30),
            (c2, "library", 12),
            (c1, "library", 3),
        ]
        for card, gate, minutes_ago in passes:
            if card is None:
                uid, decision, reason = "DEADBEEF", Decision.deny, Reason.unknown_card
            elif card.status is CardStatus.blocked:
                uid, decision, reason = card.uid, Decision.deny, Reason.blocked
            else:
                uid, decision, reason = card.uid, Decision.allow, Reason.ok
            db.add(
                AccessEvent(
                    card_id=card.id if card else None,
                    uid=uid,
                    reader_id=gate,
                    decision=decision,
                    reason=reason,
                    created_at=now - timedelta(minutes=minutes_ago),
                )
            )
        db.commit()
        print(f"Seeded 5 people, 4 cards, {len(passes)} passes. Demo card: {DEMO_CARD_UID}.")
        print("Console logins: admin / admin12345, guard / guard12345")


if __name__ == "__main__":
    main()
