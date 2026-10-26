from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import maintenance
from app.auth import CurrentUser
from app.db import get_db
from app.models import Assignment, Vehicle

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])

Db = Annotated[Session, Depends(get_db)]

MAINTENANCE_LIMIT = 15


def maintenance_alerts() -> dict:
    """Planes vencidos y por vencer de toda la flota, del más urgente al menos urgente."""
    repo = maintenance.MaintenanceRepository()
    try:
        plans = [
            maintenance.plan_to_dict(row, maintenance.compute_status(row, row["odometer_km"]))
            for row in repo.all_plans()
        ]
    finally:
        repo.close()
    alerts = sorted(
        (p for p in plans if p["status"] != maintenance.STATUS_OK), key=maintenance.urgency
    )
    return {
        "overdue": sum(p["status"] == maintenance.STATUS_OVERDUE for p in alerts),
        "due_soon": sum(p["status"] == maintenance.STATUS_DUE_SOON for p in alerts),
        "items": alerts[:MAINTENANCE_LIMIT],
        # El umbral de "por vencer", para que el tablero lo explique sin repetirlo.
        "due_soon_days": maintenance.DUE_SOON_DAYS,
        "due_soon_km": maintenance.DUE_SOON_KM,
    }


@router.get("")
def dashboard(db: Db, user: CurrentUser) -> dict:
    data: dict = {"maintenance": maintenance_alerts()}
    if user.role == "mechanic":
        # El mecánico ve solo lo que le toca: el mantenimiento.
        return data

    counts = db.execute(select(Vehicle.status, func.count()).group_by(Vehicle.status)).all()
    data["vehicles_by_status"] = {status: count for status, count in counts}

    has_driver = select(Assignment.id).where(
        Assignment.vehicle_id == Vehicle.id, Assignment.ends_on.is_(None)
    )
    without_driver = db.scalars(
        select(Vehicle)
        .where(Vehicle.status.in_(("active", "in_shop")), ~has_driver.exists())
        .order_by(Vehicle.plate)
    )
    data["vehicles_without_driver"] = [
        {"id": v.id, "plate": v.plate, "make": v.make, "model": v.model, "base": v.base}
        for v in without_driver
    ]
    return data
