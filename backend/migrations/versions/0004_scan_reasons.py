"""anti-passback and clone detection: new access_events.reason values

Revision ID: 0004
Revises: 0003
Create Date: 2026-12-02
"""
import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

_OLD = ("ok", "unknown_card", "blocked")
_NEW = (*_OLD, "passback", "suspect_clone")


def _enum(*values: str) -> sa.Enum:
    return sa.Enum(*values, name="event_reason", native_enum=False, length=16, create_constraint=True)


def _switch(old: tuple[str, ...], new: tuple[str, ...]) -> None:
    if op.get_bind().dialect.name == "sqlite":
        # SQLite can't alter a CHECK; batch mode rebuilds the table with the new one.
        with op.batch_alter_table("access_events") as batch:
            batch.alter_column("reason", existing_type=_enum(*old), type_=_enum(*new), existing_nullable=False)
    else:
        op.drop_constraint("event_reason", "access_events", type_="check")
        allowed = ", ".join(f"'{v}'" for v in new)
        op.create_check_constraint("event_reason", "access_events", f"reason IN ({allowed})")


def upgrade() -> None:
    _switch(_OLD, _NEW)


def downgrade() -> None:
    op.execute("UPDATE access_events SET reason = 'blocked' WHERE reason IN ('passback', 'suspect_clone')")
    _switch(_NEW, _OLD)
