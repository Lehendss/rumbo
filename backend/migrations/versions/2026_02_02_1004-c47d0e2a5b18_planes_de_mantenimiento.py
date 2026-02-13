"""planes de mantenimiento

Revision ID: c47d0e2a5b18
Revises: 8b2e4f6a9c31
Create Date: 2026-02-02 10:04:51.773012

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "c47d0e2a5b18"
down_revision: str | None = "8b2e4f6a9c31"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "maintenance_plans",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("interval_km", sa.Integer(), nullable=True),
        sa.Column("interval_months", sa.Integer(), nullable=True),
        sa.Column("last_done_on", sa.Date(), nullable=False),
        sa.Column("last_done_km", sa.Integer(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_maintenance_plans_vehicle_id", "maintenance_plans", ["vehicle_id"])


def downgrade() -> None:
    op.drop_index("ix_maintenance_plans_vehicle_id", table_name="maintenance_plans")
    op.drop_table("maintenance_plans")
