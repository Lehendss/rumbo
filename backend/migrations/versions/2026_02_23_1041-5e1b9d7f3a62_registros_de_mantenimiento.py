"""registros de mantenimiento

Revision ID: 5e1b9d7f3a62
Revises: c47d0e2a5b18
Create Date: 2026-02-23 10:41:07.335901

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "5e1b9d7f3a62"
down_revision: str | None = "c47d0e2a5b18"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "maintenance_records",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("plan_id", sa.Integer(), nullable=True),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("kind", sa.String(length=20), nullable=False),
        sa.Column("performed_on", sa.Date(), nullable=False),
        sa.Column("odometer_km", sa.Integer(), nullable=False),
        sa.Column("shop", sa.String(length=120), nullable=False),
        sa.Column("cost_usd", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("notes", sa.String(length=500), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["plan_id"], ["maintenance_plans.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_maintenance_records_plan_id", "maintenance_records", ["plan_id"])
    op.create_index("ix_maintenance_records_vehicle_id", "maintenance_records", ["vehicle_id"])


def downgrade() -> None:
    op.drop_index("ix_maintenance_records_vehicle_id", table_name="maintenance_records")
    op.drop_index("ix_maintenance_records_plan_id", table_name="maintenance_records")
    op.drop_table("maintenance_records")
