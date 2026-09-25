"""ordenes de trabajo

Revision ID: e8a5b2d9c716
Revises: b7e4c1a3f285
Create Date: 2026-09-14 11:03:58.120944

"""
from collections.abc import Sequence

import sqlalchemy as sa
from alembic import op

revision: str = "e8a5b2d9c716"
down_revision: str | None = "b7e4c1a3f285"
branch_labels: str | Sequence[str] | None = None
depends_on: str | Sequence[str] | None = None


def upgrade() -> None:
    op.create_table(
        "work_orders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("number", sa.Integer(), nullable=False),
        sa.Column("vehicle_id", sa.Integer(), nullable=False),
        sa.Column("plan_id", sa.Integer(), nullable=True),
        sa.Column("description", sa.String(length=500), nullable=False),
        sa.Column("priority", sa.String(length=10), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False),
        sa.Column("assignee_id", sa.Integer(), nullable=True),
        sa.Column("labor_usd", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("parts_usd", sa.Numeric(precision=10, scale=2), nullable=False),
        sa.Column("opened_at", sa.DateTime(), nullable=False),
        sa.Column("started_at", sa.DateTime(), nullable=True),
        sa.Column("completed_at", sa.DateTime(), nullable=True),
        sa.Column("cancelled_at", sa.DateTime(), nullable=True),
        sa.ForeignKeyConstraint(["assignee_id"], ["users.id"]),
        sa.ForeignKeyConstraint(["plan_id"], ["maintenance_plans.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["vehicle_id"], ["vehicles.id"]),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("number"),
    )
    op.create_index("ix_work_orders_assignee_id", "work_orders", ["assignee_id"])
    op.create_index("ix_work_orders_vehicle_id", "work_orders", ["vehicle_id"])


def downgrade() -> None:
    op.drop_index("ix_work_orders_vehicle_id", table_name="work_orders")
    op.drop_index("ix_work_orders_assignee_id", table_name="work_orders")
    op.drop_table("work_orders")
