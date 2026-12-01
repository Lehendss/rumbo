"""Lo que ve el despachador en «En vivo»: los viajes en curso y la bitácora.

Arma, a partir de las posiciones y los eventos, cómo va cada viaje (dónde está,
cuánto le falta, cuándo llega, qué incidentes tiene abiertos) y un mensaje listo
para mostrar por cada evento.
"""

from datetime import datetime

from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.clock import utcnow
from app.models import Trip, TripEvent, TripPosition
from app.services import roads
from app.services.eta import WINDOW, estimate_arrival

RECENT_EVENTS = 40
# Un viaje sin posiciones todavía (recién llegado de los datos de prueba, o antes de que
# el GPS reporte) se ubica por el tiempo transcurrido, sin pasar de esta fracción.
MAX_ESTIMATED_PROGRESS = 0.9


def estimated_km(trip: Trip, road: roads.Road, now: datetime) -> float:
    hours = max((now - trip.departed_at).total_seconds() / 3600, 0)
    return min(hours * road.average_kmh, road.km * MAX_ESTIMATED_PROGRESS)


def open_incidents(db: Session, trip_id: int) -> list[TripEvent]:
    return list(
        db.scalars(
            select(TripEvent)
            .where(
                TripEvent.trip_id == trip_id,
                TripEvent.kind == "incident",
                TripEvent.cleared_at.is_(None),
            )
            .order_by(TripEvent.occurred_at)
        )
    )


def incident_view(event: TripEvent) -> dict:
    return {
        "id": event.id,
        "place": event.place,
        "detail": event.detail,
        "delay_minutes": event.delay_minutes,
        "occurred_at": event.occurred_at,
    }


def trip_view(db: Session, trip: Trip, now: datetime | None = None) -> dict:
    """Cómo va un viaje en curso."""
    now = now or utcnow()
    road = roads.road(trip.origin, trip.destination)
    km_total = road.km if road else (trip.end_km or trip.start_km) - trip.start_km
    latest = db.scalars(
        select(TripPosition)
        .where(TripPosition.trip_id == trip.id)
        .order_by(TripPosition.recorded_at.desc(), TripPosition.id.desc())
        .limit(1)
    ).first()
    if latest is not None:
        km_done, lat, lon = latest.km, latest.lat, latest.lon
        recent = db.execute(
            select(TripPosition.recorded_at, TripPosition.km).where(
                TripPosition.trip_id == trip.id,
                TripPosition.recorded_at >= latest.recorded_at - WINDOW,
            )
        ).all()
    else:
        km_done = estimated_km(trip, road, now) if road else 0.0
        lat, lon = roads.position_at(road, km_done) if road else (None, None)
        recent = []
    incidents = open_incidents(db, trip.id)
    km_left = max(km_total - km_done, 0)
    average = road.average_kmh if road else 50.0
    eta = estimate_arrival(
        now,
        km_left,
        average,
        [(at, km) for at, km in recent],
        [i.delay_minutes or 0 for i in incidents],
    )
    return {
        "id": trip.id,
        "vehicle_id": trip.vehicle_id,
        "plate": trip.vehicle.plate,
        "vehicle_type": trip.vehicle.type,
        "driver_name": trip.driver.full_name,
        "origin": trip.origin,
        "destination": trip.destination,
        "departed_at": trip.departed_at,
        "client": trip.client,
        "cargo": trip.cargo,
        "weight_kg": trip.weight_kg,
        "km_done": round(km_done, 1),
        "km_total": km_total,
        "lat": lat,
        "lon": lon,
        "speed_kmh": round(latest.speed_kmh) if latest is not None else None,
        "last_seen_at": latest.recorded_at if latest is not None else None,
        "near": roads.place_near(road, km_done) if road else trip.origin,
        "eta": eta,
        "incidents": [incident_view(i) for i in incidents],
    }


def _duration(start: datetime, end: datetime) -> str:
    minutes = max(round((end - start).total_seconds() / 60), 0)
    hours, minutes = divmod(minutes, 60)
    return f"{hours} h {minutes:02d} min" if hours else f"{minutes} min"


def event_message(event: TripEvent, trip: Trip) -> str:
    plate = trip.vehicle.plate
    if event.kind == "departed":
        return f"{plate} salió de {trip.origin} hacia {trip.destination}"
    if event.kind == "passed":
        return f"{plate} pasó por {event.place}"
    if event.kind == "incident":
        delay = f", +{event.delay_minutes} min" if event.delay_minutes else ""
        return f"{plate} reporta {event.detail.lower()} cerca de {event.place}{delay}"
    if event.kind == "incident_cleared":
        return f"{plate}: se despejó {event.detail.lower()} cerca de {event.place}"
    if event.kind == "arrived":
        distance = f"{trip.distance_km} km en " if trip.distance_km is not None else ""
        took = _duration(trip.departed_at, trip.arrived_at or event.occurred_at)
        return f"{plate} llegó a {trip.destination} · {distance}{took}"
    return f"{plate}: {event.detail}"


def event_view(event: TripEvent, trip: Trip) -> dict:
    return {
        "id": event.id,
        "trip_id": trip.id,
        "plate": trip.vehicle.plate,
        "kind": event.kind,
        "occurred_at": event.occurred_at,
        "place": event.place,
        "detail": event.detail,
        "delay_minutes": event.delay_minutes,
        "message": event_message(event, trip),
    }


def open_trips(db: Session) -> list[Trip]:
    return list(
        db.scalars(
            select(Trip)
            .where(Trip.arrived_at.is_(None))
            .options(joinedload(Trip.vehicle), joinedload(Trip.driver))
            .order_by(Trip.departed_at)
        )
    )


def recent_events(db: Session, limit: int = RECENT_EVENTS) -> list[dict]:
    rows = db.execute(
        select(TripEvent, Trip)
        .join(Trip, Trip.id == TripEvent.trip_id)
        .options(joinedload(Trip.vehicle))
        .order_by(TripEvent.occurred_at.desc(), TripEvent.id.desc())
        .limit(limit)
    ).all()
    return [event_view(event, trip) for event, trip in rows]


def snapshot(db: Session) -> dict:
    now = utcnow()
    trips = sorted((trip_view(db, t, now) for t in open_trips(db)), key=lambda t: t["eta"])
    return {
        "server_time": now,
        "roads": [
            {
                "origin": r.origin,
                "destination": r.destination,
                "km": r.km,
                "points": [
                    {"name": p.name, "lat": p.lat, "lon": p.lon, "km": p.km} for p in r.points
                ],
            }
            for r in roads.roads()
        ],
        "cities": [
            {"name": name, "lat": lat, "lon": lon}
            for name, (lat, lon) in sorted(roads.CITY_COORDINATES.items())
        ],
        "trips": trips,
        "events": recent_events(db),
    }
