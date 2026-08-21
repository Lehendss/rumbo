"""asignaciones de conductores

Revision ID: b7e4c1a3f285
Revises: 6c2f8e0b4d57
Create Date: 2026-08-10 10:09:13.661280

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "b7e4c1a3f285"
down_revision: str | None = "6c2f8e0b4d57"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "assignments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("driver_id", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("starts_on", sa.Date(), nullable=False),
        sa.Column("ends_on", sa.Date(), nullable=True),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.ForeignKeyConstraint(["driver_id"], ["drivers.id"]),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"]),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_assignments_driver_id", "assignments", ["driver_id"])
    op.create_index("ix_assignments_vehicle_id", "assignments", ["vehicle_id"])


def downgrade() -> None:
    op.drop_index("ix_assignments_vehicle_id", table_name="assignments")
    op.drop_index("ix_assignments_driver_id", table_name="assignments")
    op.drop_table("assignments")
