from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.auth import CurrentUser, FleetManager
from app.db import get_db
from app.models import Vehicle
from app.schemas.vehicle import VehicleCreate, VehicleOut, VehicleUpdate

router = APIRouter(prefix="/api/vehicles", tags=["vehicles"])

Db = Annotated[Session, Depends(get_db)]


def get_vehicle_or_404(db: Session, vehicle_id: int) -> Vehicle:
    vehicle = db.get(Vehicle, vehicle_id)
    if vehicle is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehículo no encontrado")
    return vehicle


@router.get("", response_model=list[VehicleOut])
def list_vehicles(db: Db, user: CurrentUser, include_retired: bool = False) -> list[Vehicle]:
    query = select(Vehicle).order_by(Vehicle.plate)
    if not include_retired:
        query = query.where(Vehicle.status != "retired")
    return list(db.scalars(query))


@router.post("", response_model=VehicleOut, status_code=status.HTTP_201_CREATED)
def create_vehicle(data: VehicleCreate, db: Db, user: FleetManager) -> Vehicle:
    if db.scalar(select(Vehicle).where(Vehicle.plate == data.plate)):
        raise HTTPException(
            status.HTTP_409_CONFLICT, f"Ya existe un vehículo con la placa {data.plate}"
        )
    vehicle = Vehicle(**data.model_dump())
    db.add(vehicle)
    db.commit()
    return vehicle


@router.get("/{vehicle_id}", response_model=VehicleOut)
def get_vehicle(vehicle_id: int, db: Db, user: CurrentUser) -> Vehicle:
    return get_vehicle_or_404(db, vehicle_id)


@router.patch("/{vehicle_id}", response_model=VehicleOut)
def update_vehicle(vehicle_id: int, data: VehicleUpdate, db: Db, user: CurrentUser) -> Vehicle:
    vehicle = get_vehicle_or_404(db, vehicle_id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(vehicle, field, value)
    db.commit()
    return vehicle
