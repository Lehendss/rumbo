from datetime import datetime
from decimal import Decimal

from sqlalchemy import ForeignKey, Numeric, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.clock import utcnow
from app.db import Base, UTCDateTime
from app.models.user import User
from app.models.vehicle import Vehicle

PRIORITIES = ("low", "medium", "high")
WORK_ORDER_STATUSES = ("open", "in_progress", "completed", "cancelled")


class WorkOrder(Base):
    """Orden de trabajo del taller: qué se repara, quién lo hace y cuánto cuesta."""

    __tablename__ = "work_orders"

    id: Mapped[int] = mapped_column(primary_key=True)
    number: Mapped[int] = mapped_column(unique=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), index=True)
    plan_id: Mapped[int | None] = mapped_column(
        ForeignKey("maintenance_plans.id", ondelete="SET NULL")
    )
    description: Mapped[str] = mapped_column(String(500))
    priority: Mapped[str] = mapped_column(String(10), default="medium")
    status: Mapped[str] = mapped_column(String(20), default="open")
    assignee_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), index=True)
    labor_usd: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    parts_usd: Mapped[Decimal] = mapped_column(Numeric(10, 2), default=Decimal("0"))
    opened_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    started_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    completed_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    cancelled_at: Mapped[datetime | None] = mapped_column(UTCDateTime)

    vehicle: Mapped[Vehicle] = relationship()
    assignee: Mapped[User | None] = relationship()

    @property
    def code(self) -> str:
        return f"OT-{self.number:04d}"
