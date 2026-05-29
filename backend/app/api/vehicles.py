from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.auth import CurrentUser, FleetManager
from app.db import get_db
from app.models import Vehicle
from app.schemas.vehicle import (
    Base,
    VehicleCreate,
    VehicleOut,
    VehiclePage,
    VehicleStatus,
    VehicleType,
    VehicleUpdate,
)

router = APIRouter(prefix="/api/vehicles", tags=["vehicles"])

Db = Annotated[Session, Depends(get_db)]


def get_vehicle_or_404(db: Session, vehicle_id: int) -> Vehicle:
    vehicle = db.get(Vehicle, vehicle_id)
    if vehicle is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Vehículo no encontrado")
    return vehicle


@router.get("", response_model=VehiclePage)
def list_vehicles(
    db: Db,
    user: CurrentUser,
    vehicle_status: Annotated[VehicleStatus | None, Query(alias="status")] = None,
    base: Base | None = None,
    vehicle_type: Annotated[VehicleType | None, Query(alias="type")] = None,
    q: str | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
) -> dict:
    query = select(Vehicle)
    if vehicle_status:
        query = query.where(Vehicle.status == vehicle_status)
    else:
        # Los dados de baja solo aparecen si se filtra por ese estado.
        query = query.where(Vehicle.status != "retired")
    if base:
        query = query.where(Vehicle.base == base)
    if vehicle_type:
        query = query.where(Vehicle.type == vehicle_type)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.where(
            or_(
                Vehicle.plate.ilike(pattern),
                Vehicle.make.ilike(pattern),
                Vehicle.model.ilike(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    items = db.scalars(
        query.order_by(Vehicle.plate).offset((page - 1) * page_size).limit(page_size)
    )
    return {"items": list(items), "total": total, "page": page, "page_size": page_size}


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
