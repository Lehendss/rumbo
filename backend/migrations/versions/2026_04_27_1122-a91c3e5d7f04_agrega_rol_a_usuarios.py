"""agrega rol a usuarios

Revision ID: a91c3e5d7f04
Revises: 5e1b9d7f3a62
Create Date: 2026-04-27 11:22:36.540118

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "a91c3e5d7f04"
down_revision: str | None = "5e1b9d7f3a62"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    # Los usuarios que ya existen quedan como jefes de flota; el administrador se
    # asigna a mano.
    with op.batch_alter_table("users") as batch_op:
        batch_op.add_column(
            sa.Column("role", sa.String(length=20), nullable=False, server_default="fleet_manager")
        )


def downgrade() -> None:
    with op.batch_alter_table("users") as batch_op:
        batch_op.drop_column("role")
