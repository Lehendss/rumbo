"""carga de los viajes

Revision ID: 4b7d2e9a1c60
Revises: f19c6d3e8a40
Create Date: 2026-12-01 10:10:00.000000

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "4b7d2e9a1c60"
down_revision: str | None = "f19c6d3e8a40"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    with op.batch_alter_table("trips") as batch_op:
        batch_op.add_column(
            sa.Column("client", sa.String(length=120), nullable=False, server_default="")
        )
        batch_op.add_column(
            sa.Column("cargo", sa.String(length=120), nullable=False, server_default="")
        )
        batch_op.add_column(
            sa.Column("weight_kg", sa.Integer(), nullable=False, server_default="0")
        )


def downgrade() -> None:
    with op.batch_alter_table("trips") as batch_op:
        batch_op.drop_column("weight_kg")
        batch_op.drop_column("cargo")
        batch_op.drop_column("client")
