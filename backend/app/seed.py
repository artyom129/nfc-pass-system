"""Adds demo people, cards and a few gate passes. Run after migrations: `python -m app.seed`."""

import random
from datetime import datetime, timedelta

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
        admin = User(name="Rachel Brooks", role=Role.admin, login="admin", password_hash=hash_password("admin12345"))
        guard = User(name="Marcus Hayes", role=Role.guard, login="guard", password_hash=hash_password("guard12345"))
        emily = User(name="Emily Carter", role=Role.student)
        jake = User(name="Jake Morrison", role=Role.student)
        madison = User(name="Madison Reed", role=Role.student)

        c1 = Card(uid=DEMO_CARD_UID, user=emily)
        c2 = Card(uid="045C19AA723E80", user=jake)
        c3 = Card(uid="7A3F0C11", user=madison, status=CardStatus.blocked)
        c4 = Card(uid="04D2E97B1A6C80", user=guard)
        db.add_all([admin, guard, emily, jake, madison, c1, c2, c3, c4])
        db.flush()

        now = utcnow()
        # A believable last day: a few recent taps you can recognise, plus the morning
        # rush, lunch and the evening, so the overview chart has a shape on first run.
        passes = [
            (c1, "main-gate", 95),
            (c2, "main-gate", 80),
            (c3, "main-gate", 64),
            (None, "library", 41),
            (c4, "main-gate", 30),
            (c2, "library", 12),
            (c1, "library", 3),
        ]
        rng = random.Random(7)  # fixed seed: the same day shape every time you reseed
        regulars = [c1, c2, c4]
        # How busy each hour of a school day is, by local wall-clock time.
        busy = {7: 3, 8: 9, 9: 6, 10: 2, 11: 2, 12: 5, 13: 4, 14: 2, 15: 3, 16: 2, 17: 6, 18: 4, 19: 2, 20: 1}
        local_now = datetime.now().astimezone()
        for hours_ago in range(2, 24):
            hour = (local_now - timedelta(hours=hours_ago)).hour
            for _ in range(busy.get(hour, 0)):
                card = rng.choice(regulars + [c3] if rng.random() < 0.12 else regulars)
                gate = rng.choice(["main-gate", "main-gate", "library"])
                passes.append((card, gate, hours_ago * 60 + rng.randint(0, 55)))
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
