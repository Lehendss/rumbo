from datetime import datetime

from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.clock import utcnow
from app.db import Base, UTCDateTime
from app.models.driver import Driver
from app.models.vehicle import Vehicle


class Trip(Base):
    """Un viaje entre ciudades. Sin llegada todavía: el vehículo está en ruta."""

    __tablename__ = "trips"

    id: Mapped[int] = mapped_column(primary_key=True)
    vehicle_id: Mapped[int] = mapped_column(ForeignKey("vehicles.id"), index=True)
    driver_id: Mapped[int] = mapped_column(ForeignKey("drivers.id"), index=True)
    origin: Mapped[str] = mapped_column(String(40))
    destination: Mapped[str] = mapped_column(String(40))
    departed_at: Mapped[datetime] = mapped_column(UTCDateTime)
    arrived_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    start_km: Mapped[int]
    end_km: Mapped[int | None]
    # Qué lleva: el cliente que despacha, la carga y su peso.
    client: Mapped[str] = mapped_column(String(120), default="")
    cargo: Mapped[str] = mapped_column(String(120), default="")
    weight_kg: Mapped[int] = mapped_column(default=0)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)

    vehicle: Mapped[Vehicle] = relationship()
    driver: Mapped[Driver] = relationship()

    @property
    def distance_km(self) -> int | None:
        return None if self.end_km is None else self.end_km - self.start_km
