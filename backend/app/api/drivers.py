from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.auth import CurrentUser, FleetManager
from app.db import get_db
from app.models import Driver
from app.schemas.driver import Base, DriverCreate, DriverOut, DriverPage, DriverUpdate

router = APIRouter(prefix="/api/drivers", tags=["drivers"])

Db = Annotated[Session, Depends(get_db)]


def get_driver_or_404(db: Session, driver_id: int) -> Driver:
    driver = db.get(Driver, driver_id)
    if driver is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Conductor no encontrado")
    return driver


def _ensure_unique_cedula(db: Session, cedula: str, driver_id: int | None = None) -> None:
    existing = db.scalar(select(Driver).where(Driver.cedula == cedula))
    if existing is not None and existing.id != driver_id:
        raise HTTPException(
            status.HTTP_409_CONFLICT, f"Ya existe un conductor con la cédula {cedula}"
        )


@router.get("", response_model=DriverPage)
def list_drivers(
    db: Db,
    user: CurrentUser,
    q: str | None = None,
    base: Base | None = None,
    include_inactive: bool = False,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
) -> dict:
    query = select(Driver)
    if not include_inactive:
        query = query.where(Driver.active)
    if base:
        query = query.where(Driver.base == base)
    if q:
        pattern = f"%{q.strip()}%"
        query = query.where(
            or_(
                Driver.first_name.ilike(pattern),
                Driver.last_name.ilike(pattern),
                Driver.cedula.like(pattern),
            )
        )

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    drivers = db.scalars(
        query.order_by(Driver.last_name, Driver.first_name)
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    return {"items": list(drivers), "total": total, "page": page, "page_size": page_size}


@router.post("", response_model=DriverOut, status_code=status.HTTP_201_CREATED)
def create_driver(data: DriverCreate, db: Db, user: FleetManager) -> Driver:
    _ensure_unique_cedula(db, data.cedula)
    driver = Driver(**data.model_dump())
    db.add(driver)
    db.commit()
    return driver


@router.get("/{driver_id}", response_model=DriverOut)
def get_driver(driver_id: int, db: Db, user: CurrentUser) -> Driver:
    return get_driver_or_404(db, driver_id)


@router.patch("/{driver_id}", response_model=DriverOut)
def update_driver(driver_id: int, data: DriverUpdate, db: Db, user: FleetManager) -> Driver:
    driver = get_driver_or_404(db, driver_id)
    if data.cedula is not None:
        _ensure_unique_cedula(db, data.cedula, driver.id)
    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(driver, field, value)
    db.commit()
    return driver
