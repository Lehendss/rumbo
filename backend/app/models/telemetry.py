from datetime import datetime

from sqlalchemy import ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from app.clock import utcnow
from app.db import Base, UTCDateTime

EVENT_KINDS = ("departed", "passed", "incident", "incident_cleared", "arrived")


class TripPosition(Base):
    """Una posición que mandó el GPS del camión durante un viaje."""

    __tablename__ = "trip_positions"
    __table_args__ = (Index("ix_trip_positions_trip_id_recorded_at", "trip_id", "recorded_at"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"))
    recorded_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    lat: Mapped[float]
    lon: Mapped[float]
    km: Mapped[float]  # recorridos desde el inicio del viaje, por la carretera
    speed_kmh: Mapped[float] = mapped_column(default=0)


class TripEvent(Base):
    """Lo que pasa en un viaje: salió, pasó por un pueblo, un incidente, llegó.

    Un incidente sigue abierto mientras cleared_at esté vacío.
    """

    __tablename__ = "trip_events"

    id: Mapped[int] = mapped_column(primary_key=True)
    trip_id: Mapped[int] = mapped_column(ForeignKey("trips.id", ondelete="CASCADE"), index=True)
    kind: Mapped[str] = mapped_column(String(20))
    occurred_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, index=True)
    place: Mapped[str] = mapped_column(String(60), default="")
    detail: Mapped[str] = mapped_column(String(200), default="")
    delay_minutes: Mapped[int | None]
    cleared_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
