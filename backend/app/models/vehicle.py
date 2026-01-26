from datetime import datetime

from sqlalchemy import String
from sqlalchemy.orm import Mapped, mapped_column

from app.clock import utcnow
from app.db import Base, UTCDateTime

VEHICLE_TYPES = ("heavy_truck", "light_truck", "van", "pickup")
VEHICLE_STATUSES = ("active", "in_shop", "out_of_service", "retired")
BASES = ("Cuenca", "Guayaquil")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(primary_key=True)
    plate: Mapped[str] = mapped_column(String(8), unique=True)
    make: Mapped[str] = mapped_column(String(60))
    model: Mapped[str] = mapped_column(String(60))
    year: Mapped[int]
    type: Mapped[str] = mapped_column(String(20))
    base: Mapped[str] = mapped_column(String(20))
    odometer_km: Mapped[int] = mapped_column(default=0)
    status: Mapped[str] = mapped_column(String(20), default="active")
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
