"""Lo que manda el GPS de los camiones: posiciones, eventos, salidas y llegadas.

Las salidas y las llegadas pasan por las mismas reglas de los viajes que usa el jefe
de flota (app/services/trips.py): el GPS no se salta ninguna.
"""

import random
from datetime import datetime, timedelta

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.clock import local_today, utcnow
from app.models import Trip, TripEvent, TripPosition, Vehicle
from app.services import roads
from app.services.assignments import assignment_on
from app.services.cargo import pick_cargo
from app.services.live import open_incidents, open_trips
from app.services.trips import TripError, close_trip, open_trip

# Las posiciones de los viajes que terminaron hace más que esto se borran: ya no se
# dibujan y la tabla crecería sin fin con el simulador encendido día y noche.
KEEP_POSITIONS = timedelta(hours=48)

_cargo_rng = random.Random()


class TelemetryError(ValueError):
    pass


def current_city(db: Session, vehicle: Vehicle) -> tuple[str, datetime | None]:
    """Dónde está un vehículo que no está en viaje: donde terminó el último, o su sede."""
    last = db.scalars(
        select(Trip)
        .where(Trip.vehicle_id == vehicle.id, Trip.arrived_at.is_not(None))
        .order_by(Trip.arrived_at.desc())
        .limit(1)
    ).first()
    if last is None:
        return vehicle.base, None
    return last.destination, last.arrived_at


def state(db: Session) -> dict:
    """Lo que el simulador necesita para retomar: viajes abiertos y vehículos libres."""
    today = local_today()
    trips = []
    for trip in open_trips(db):
        last_km = db.scalars(
            select(TripPosition.km)
            .where(TripPosition.trip_id == trip.id)
            .order_by(TripPosition.recorded_at.desc(), TripPosition.id.desc())
            .limit(1)
        ).first()
        trips.append(
            {
                "id": trip.id,
                "vehicle_id": trip.vehicle_id,
                "plate": trip.vehicle.plate,
                "vehicle_type": trip.vehicle.type,
                "base": trip.vehicle.base,
                "origin": trip.origin,
                "destination": trip.destination,
                "departed_at": trip.departed_at,
                "km": last_km,
                "incidents": [
                    {
                        "id": i.id,
                        "place": i.place,
                        "detail": i.detail,
                        "delay_minutes": i.delay_minutes,
                        "occurred_at": i.occurred_at,
                    }
                    for i in open_incidents(db, trip.id)
                ],
            }
        )
    busy = {t["vehicle_id"] for t in trips}
    vehicles = []
    active = select(Vehicle).where(Vehicle.status == "active").order_by(Vehicle.id)
    for vehicle in db.scalars(active):
        if vehicle.id in busy:
            continue
        city, arrived_at = current_city(db, vehicle)
        vehicles.append(
            {
                "id": vehicle.id,
                "plate": vehicle.plate,
                "type": vehicle.type,
                "base": vehicle.base,
                "city": city,
                "has_driver": assignment_on(db, vehicle.id, today) is not None,
                "last_arrived_at": arrived_at,
            }
        )
    return {"server_time": utcnow(), "trips": trips, "vehicles": vehicles}


def get_open_trip(db: Session, trip_id: int) -> Trip:
    trip = db.get(Trip, trip_id)
    if trip is None:
        raise TelemetryError("Viaje no encontrado")
    if trip.arrived_at is not None:
        raise TripError("El viaje ya está cerrado")
    return trip


def record_position(
    db: Session,
    trip: Trip,
    lat: float,
    lon: float,
    km: float,
    speed_kmh: float,
    recorded_at: datetime | None = None,
) -> TripPosition:
    now = utcnow()
    # Un reloj adelantado en el equipo no pone posiciones en el futuro.
    at = min(recorded_at, now) if recorded_at is not None else now
    position = TripPosition(
        trip_id=trip.id, recorded_at=at, lat=lat, lon=lon, km=km, speed_kmh=speed_kmh
    )
    db.add(position)
    return position


def record_event(
    db: Session,
    trip: Trip,
    kind: str,
    place: str = "",
    detail: str = "",
    delay_minutes: int | None = None,
    incident_id: int | None = None,
) -> TripEvent:
    now = utcnow()
    if kind == "incident_cleared":
        incident = db.get(TripEvent, incident_id) if incident_id is not None else None
        if incident is None or incident.trip_id != trip.id or incident.kind != "incident":
            raise TelemetryError("Incidente no encontrado")
        if incident.cleared_at is not None:
            raise TripError("El incidente ya estaba despejado")
        incident.cleared_at = now
        place, detail = place or incident.place, detail or incident.detail
    event = TripEvent(
        trip_id=trip.id,
        kind=kind,
        occurred_at=now,
        place=place,
        detail=detail,
        delay_minutes=delay_minutes if kind == "incident" else None,
    )
    db.add(event)
    return event


def depart(db: Session, vehicle: Vehicle, destination: str) -> tuple[Trip, TripEvent]:
    """El camión sale de la ciudad donde está hacia destination, con su conductor de hoy."""
    origin, _ = current_city(db, vehicle)
    if roads.road(origin, destination) is None:
        raise TripError(f"No hay carretera de {origin} a {destination}")
    assignment = assignment_on(db, vehicle.id, local_today())
    if assignment is None:
        raise TripError(f"El vehículo {vehicle.plate} no tiene conductor asignado hoy")
    client, cargo, weight_kg = pick_cargo(_cargo_rng, origin, vehicle.type)
    trip = open_trip(
        db,
        vehicle,
        assignment.driver,
        origin,
        destination,
        utcnow(),
        client=client,
        cargo=cargo,
        weight_kg=weight_kg,
    )
    db.flush()
    event = record_event(db, trip, "departed", place=origin, detail=f"hacia {destination}")
    return trip, event


def arrive(db: Session, trip: Trip, end_km: int | None = None) -> TripEvent:
    road = roads.road(trip.origin, trip.destination)
    if end_km is None:
        end_km = trip.start_km + (road.km if road else 0)
    close_trip(db, trip, utcnow(), end_km)
    for incident in open_incidents(db, trip.id):
        incident.cleared_at = trip.arrived_at
    event = record_event(db, trip, "arrived", place=trip.destination)
    prune_positions(db)
    return event


def prune_positions(db: Session) -> None:
    old_trips = select(Trip.id).where(Trip.arrived_at < utcnow() - KEEP_POSITIONS)
    db.execute(delete(TripPosition).where(TripPosition.trip_id.in_(old_trips)))
