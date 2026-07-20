"""crea conductores

Revision ID: 6c2f8e0b4d57
Revises: d3f8a2c6e914
Create Date: 2026-07-20 11:30:44.218765

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "6c2f8e0b4d57"
down_revision: str | None = "d3f8a2c6e914"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "drivers",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("first_name", sa.String(length=80), nullable=False),
        sa.Column("last_name", sa.String(length=80), nullable=False),
        sa.Column("cedula", sa.String(length=10), nullable=False),
        sa.Column("phone", sa.String(length=20), nullable=False),
        sa.Column("license_type", sa.String(length=1), nullable=False),
        sa.Column("license_expires_on", sa.Date(), nullable=False),
        sa.Column("base", sa.String(length=20), nullable=False),
        sa.Column("active", sa.Boolean(), nullable=False),
        sa.Column("created_at", sa.DateTime(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("cedula"),
    )


def downgrade() -> None:
    op.drop_table("drivers")
