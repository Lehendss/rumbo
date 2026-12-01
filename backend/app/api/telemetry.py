"""Lo que manda el GPS de los camiones. Se autentica con la clave del equipo, no con
una sesión de usuario."""

import secrets
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from sqlalchemy.orm import Session

from app.clock import utcnow
from app.config import settings
from app.db import get_db
from app.models import Vehicle
from app.schemas.live import LiveEvent, LiveTrip
from app.schemas.telemetry import ArrivalIn, DepartureIn, EventIn, PositionIn
from app.services import simulation, telemetry
from app.services.broadcast import broadcaster
from app.services.live import event_view, trip_view
from app.services.trips import TripError


def require_device(x_device_key: Annotated[str | None, Header()] = None) -> None:
    if not x_device_key or not secrets.compare_digest(x_device_key, settings.device_key):
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Clave de equipo no válida")


router = APIRouter(
    prefix="/api/telemetry", tags=["telemetry"], dependencies=[Depends(require_device)]
)

Db = Annotated[Session, Depends(get_db)]


def _errors(error: Exception) -> HTTPException:
    if isinstance(error, telemetry.TelemetryError):
        return HTTPException(status.HTTP_404_NOT_FOUND, str(error))
    return HTTPException(status.HTTP_409_CONFLICT, str(error))


@router.get("/simulation")
def get_simulation() -> dict:
    """A qué velocidad tiene que ir el simulador. `speed` None: a la suya."""
    boost = simulation.control.current(utcnow())
    return {"speed": boost.speed if boost else None}


@router.get("/state")
def get_state(db: Db) -> dict:
    return telemetry.state(db)


@router.post("/positions", status_code=status.HTTP_204_NO_CONTENT)
def post_position(data: PositionIn, db: Db) -> Response:
    try:
        trip = telemetry.get_open_trip(db, data.trip_id)
    except (TripError, telemetry.TelemetryError) as error:
        raise _errors(error) from error
    telemetry.record_position(
        db, trip, data.lat, data.lon, data.km, data.speed_kmh, data.recorded_at
    )
    db.commit()
    broadcaster.publish("trip", trip_view(db, trip))
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/events", response_model=LiveEvent, status_code=status.HTTP_201_CREATED)
def post_event(data: EventIn, db: Db) -> dict:
    try:
        trip = telemetry.get_open_trip(db, data.trip_id)
        event = telemetry.record_event(
            db, trip, data.kind, data.place, data.detail, data.delay_minutes, data.incident_id
        )
    except (TripError, telemetry.TelemetryError) as error:
        raise _errors(error) from error
    db.commit()
    view = event_view(event, trip)
    broadcaster.publish("event", view)
    broadcaster.publish("trip", trip_view(db, trip))
    return view


@router.post("/departures", response_model=LiveTrip, status_code=status.HTTP_201_CREATED)
def post_departure(data: DepartureIn, db: Db) -> dict:
    vehicle = db.get(Vehicle, data.vehicle_id)
    if vehicle is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehículo no encontrado")
    try:
        trip, event = telemetry.depart(db, vehicle, data.destination)
    except TripError as error:
        raise _errors(error) from error
    db.commit()
    view = trip_view(db, trip)
    broadcaster.publish("event", event_view(event, trip))
    broadcaster.publish("trip", view)
    return view


@router.post("/arrivals", response_model=LiveEvent)
def post_arrival(data: ArrivalIn, db: Db) -> dict:
    try:
        trip = telemetry.get_open_trip(db, data.trip_id)
        event = telemetry.arrive(db, trip, data.end_km)
    except (TripError, telemetry.TelemetryError) as error:
        raise _errors(error) from error
    db.commit()
    view = event_view(event, trip)
    broadcaster.publish("event", view)
    broadcaster.publish("closed", {"id": trip.id})
    return view

