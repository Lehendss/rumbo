from typing import Annotated, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.api.drivers import get_driver_or_404
from app.api.vehicles import get_vehicle_or_404
from app.auth import CurrentUser, FleetManager
from app.db import get_db
from app.models import Trip
from app.schemas.trip import TripClose, TripCreate, TripOut, TripPage
from app.services.trips import CITIES, TripError, close_trip, open_trip

router = APIRouter(prefix="/api/trips", tags=["trips"])

Db = Annotated[Session, Depends(get_db)]


@router.get("/cities")
def list_cities(user: CurrentUser) -> list[str]:
    return list(CITIES)


@router.get("", response_model=TripPage)
def list_trips(
    db: Db,
    user: CurrentUser,
    vehicle_id: int | None = None,
    driver_id: int | None = None,
    trip_status: Annotated[Literal["open", "closed"] | None, Query(alias="status")] = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
) -> dict:
    query = select(Trip)
    if vehicle_id:
        query = query.where(Trip.vehicle_id == vehicle_id)
    if driver_id:
        query = query.where(Trip.driver_id == driver_id)
    if trip_status == "open":
        query = query.where(Trip.arrived_at.is_(None))
    elif trip_status == "closed":
        query = query.where(Trip.arrived_at.is_not(None))

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    trips = db.scalars(
        query.options(joinedload(Trip.vehicle), joinedload(Trip.driver))
        .order_by(Trip.departed_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {
        "items": [TripOut.from_model(t) for t in trips],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("", response_model=TripOut, status_code=status.HTTP_201_CREATED)
def create_trip(data: TripCreate, db: Db, user: FleetManager) -> TripOut:
    vehicle = get_vehicle_or_404(db, data.vehicle_id)
    driver = get_driver_or_404(db, data.driver_id)
    try:
        trip = open_trip(
            db,
            vehicle,
            driver,
            data.origin,
            data.destination,
            data.departed_at,
            data.start_km,
            data.client,
            data.cargo,
            data.weight_kg,
        )
    except TripError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    db.commit()
    return TripOut.from_model(trip)


@router.post("/{trip_id}/close", response_model=TripOut)
def finish_trip(trip_id: int, data: TripClose, db: Db, user: FleetManager) -> TripOut:
    trip = db.get(Trip, trip_id)
    if trip is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Viaje no encontrado")
    try:
        close_trip(db, trip, data.arrived_at, data.end_km)
    except TripError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    db.commit()
    return TripOut.from_model(trip)
