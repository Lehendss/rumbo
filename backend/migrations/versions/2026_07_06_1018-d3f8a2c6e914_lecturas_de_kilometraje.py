"""lecturas de kilometraje

Revision ID: d3f8a2c6e914
Revises: a91c3e5d7f04
Create Date: 2026-07-06 10:18:22.906417

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "d3f8a2c6e914"
down_revision: str | None = "a91c3e5d7f04"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "odometer_readings",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("reading_km", sa.Integer(), nullable=False),
        sa.Column("recorded_at", sa.DateTime(), nullable=False),
        sa.Column("source", sa.String(length=20), nullable=False),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_odometer_readings_vehicle_id", "odometer_readings", ["vehicle_id"])
    # El kilometraje que ya tiene cada vehículo queda como su primera lectura.
    op.execute(
        "INSERT INTO odometer_readings (vehicle_id, reading_km, recorded_at, source) "
        "SELECT id, odometer_km, created_at, 'initial' FROM vehicles"
    )


def downgrade() -> None:
    op.drop_index("ix_odometer_readings_vehicle_id", table_name="odometer_readings")
    op.drop_table("odometer_readings")
