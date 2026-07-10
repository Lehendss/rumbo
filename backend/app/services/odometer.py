from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.clock import utcnow
from app.models import OdometerReading, Vehicle


class OdometerError(ValueError):
    pass


def record_reading(
    db: Session,
    vehicle: Vehicle,
    reading_km: int,
    source: str = "manual",
    recorded_at: datetime | None = None,
) -> OdometerReading:
    """Registra una lectura del odómetro y actualiza el kilometraje del vehículo.

    El odómetro no retrocede: una lectura menor que la anterior se rechaza.
    """
    last = db.scalars(
        select(OdometerReading)
        .where(OdometerReading.vehicle_id == vehicle.id)
        .order_by(OdometerReading.recorded_at)
        .limit(1)
    ).first()
    if last is not None and reading_km < last.reading_km:
        raise OdometerError(
            f"La lectura no puede ser menor que la anterior ({last.reading_km} km)"
        )

    reading = OdometerReading(
        vehicle_id=vehicle.id,
        reading_km=reading_km,
        recorded_at=recorded_at or utcnow(),
        source=source,
    )
    db.add(reading)
    vehicle.odometer_km = reading_km
    return reading
