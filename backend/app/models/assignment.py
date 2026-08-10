from datetime import date, datetime

from sqlalchemy import ForeignKey
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.clock import utcnow
from app.db import Base, UTCDateTime
from app.models.driver import Driver
from app.models.vehicle import Vehicle


class Assignment(Base):
    """Qué conductor maneja qué vehículo y desde cuándo. ends_on vacío: sigue vigente."""

    __tablename__ = "assignments"

    id: Mapped[int] = mapped_column(primary_key=True)
    driver_id: Mapped[int] = mapped_column(ForeignKey("drivers.id"), index=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), index=True)
    starts_on: Mapped[date]
    ends_on: Mapped[date | None]
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    driver: Mapped[Driver] = relationship()
    vehicle: Mapped[Vehicle] = relationship()
