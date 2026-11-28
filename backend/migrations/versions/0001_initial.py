"""initial schema: users, cards, access_events

Revision ID: 0001
Revises:
Create Date: 2026-11-28
"""
import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def _enum(name: str, *values: str) -> sa.Enum:
    return sa.Enum(*values, name=name, native_enum=False, length=16, create_constraint=True)


def upgrade() -> None:
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(120), nullable=False),
        sa.Column("role", _enum("user_role", "student", "guard", "admin"), nullable=False),
    )
    op.create_table(
        "cards",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("uid", sa.String(20), nullable=False),
        sa.Column("user_id", sa.Integer(), sa.ForeignKey("users.id"), nullable=False),
        sa.Column("status", _enum("card_status", "active", "blocked"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_cards_uid", "cards", ["uid"], unique=True)
    op.create_index("ix_cards_user_id", "cards", ["user_id"])
    op.create_table(
        "access_events",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("card_id", sa.Integer(), sa.ForeignKey("cards.id"), nullable=True),
        sa.Column("uid", sa.String(20), nullable=False),
        sa.Column("reader_id", sa.String(64), nullable=False),
        sa.Column("decision", _enum("event_decision", "allow", "deny"), nullable=False),
        sa.Column("reason", _enum("event_reason", "ok", "unknown_card", "blocked"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_access_events_card_id", "access_events", ["card_id"])
    op.create_index("ix_access_events_uid", "access_events", ["uid"])
    op.create_index("ix_access_events_reader_id", "access_events", ["reader_id"])
    op.create_index("ix_access_events_created_at", "access_events", ["created_at"])


def downgrade() -> None:
    op.drop_table("access_events")
    op.drop_table("cards")
    op.drop_table("users")
