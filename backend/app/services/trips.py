"""Reglas de los viajes.

- El conductor tiene que estar asignado al vehículo el día de la salida.
- Un vehículo en taller o fuera de servicio no sale de viaje.
- Un vehículo no puede tener dos viajes abiertos.
- Al cerrar el viaje, los km de llegada pasan a ser el kilometraje del vehículo.
"""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.clock import LOCAL_TZ
from app.models import Driver, OdometerReading, Trip, Vehicle
from app.services.assignments import assignment_on

CITIES = ("Azogues", "Cuenca", "Gualaceo", "Guayaquil", "Loja", "Machala", "Paute")


class TripError(ValueError):
    pass


def open_trip(
    db: Session,
    vehicle: Vehicle,
    driver: Driver,
    origin: str,
    destination: str,
    departed_at: datetime,
    start_km: int | None = None,
    client: str = "",
    cargo: str = "",
    weight_kg: int = 0,
) -> Trip:
    if origin == destination:
        raise TripError("El origen y el destino son la misma ciudad")
    if vehicle.status != "active":
        raise TripError(f"El vehículo {vehicle.plate} no está disponible para viajar")
    open_trip = db.scalar(
        select(Trip).where(Trip.vehicle_id == vehicle.id, Trip.arrived_at.is_(None))
    )
    if open_trip is not None:
        raise TripError(f"El vehículo {vehicle.plate} ya está en un viaje")

    departure_day = departed_at.astimezone(LOCAL_TZ).date()
    assignment = assignment_on(db, vehicle.id, departure_day)
    if assignment is None or assignment.driver_id != driver.id:
        raise TripError(f"{driver.full_name} no está asignado a {vehicle.plate} en esa fecha")

    trip = Trip(
        vehicle=vehicle,
        driver=driver,
        origin=origin,
        destination=destination,
        departed_at=departed_at,
        start_km=vehicle.odometer_km if start_km is None else start_km,
        client=client,
        cargo=cargo,
        weight_kg=weight_kg,
    )
    db.add(trip)
    return trip


def close_trip(db: Session, trip: Trip, arrived_at: datetime, end_km: int) -> None:
    if trip.arrived_at is not None:
        raise TripError("El viaje ya está cerrado")
    if arrived_at < trip.departed_at:
        raise TripError("La llegada no puede ser anterior a la salida")

    trip.arrived_at = arrived_at
    trip.end_km = end_km
    # La llegada es la lectura más reciente del odómetro.
    trip.vehicle.odometer_km = end_km
    db.add(
        OdometerReading(
            vehicle_id=trip.vehicle_id, reading_km=end_km, recorded_at=arrived_at, source="trip"
        )
    )
