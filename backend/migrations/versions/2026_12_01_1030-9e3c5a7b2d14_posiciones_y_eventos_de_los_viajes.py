"""posiciones y eventos de los viajes

Revision ID: 9e3c5a7b2d14
Revises: 4b7d2e9a1c60
Create Date: 2026-12-01 10:30:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "9e3c5a7b2d14"
down_revision: str | None = "4b7d2e9a1c60"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "trip_positions",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("trip_id", sa.Integer(), nullable=False),
        sa.Column("recorded_at", sa.DateTime(), nullable=False),
        sa.Column("lat", sa.Double(), nullable=False),
        sa.Column("lon", sa.Double(), nullable=False),
        sa.Column("km", sa.Double(), nullable=False),
        sa.Column("speed_kmh", sa.Double(), nullable=False),
        sa.ForeignKeyConstraint(["trip_id"], ["trips.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_trip_positions_trip_id_recorded_at", "trip_positions", ["trip_id", "recorded_at"]
    )
    op.create_table(
        "trip_events",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("trip_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("place", sa.String(length=60), nullable=False),
        sa.Column("detail", sa.String(length=200), nullable=False),
        sa.Column("delay_minutes", sa.Integer(), nullable=True),
        sa.Column("cleared_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["trip_id"], ["trips.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_trip_events_trip_id", "trip_events", ["trip_id"])
    op.create_index("ix_trip_events_occurred_at", "trip_events", ["occurred_at"])


def downgrade() -> None:
    op.drop_index("ix_trip_events_occurred_at", table_name="trip_events")
    op.drop_index("ix_trip_events_trip_id", table_name="trip_events")
    op.drop_table("trip_events")
    op.drop_index("ix_trip_positions_trip_id_recorded_at", table_name="trip_positions")
    op.drop_table("trip_positions")
