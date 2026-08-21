from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.drivers import get_driver_or_404
from app.api.vehicles import get_vehicle_or_404
from app.auth import CurrentUser, FleetManager
from app.clock import local_today
from app.db import get_db
from app.models import Assignment
from app.schemas.assignment import AssignmentCreate, AssignmentEnd, AssignmentOut
from app.services.assignments import AssignmentError, assign, end_assignment

router = APIRouter(tags=["assignments"])

Db = Annotated[Session, Depends(get_db)]


def _history(db: Session, **filters: int) -> list[AssignmentOut]:
    query = select(Assignment).filter_by(**filters)
    query = query.order_by(Assignment.starts_on.desc(), Assignment.id.desc())
    return [AssignmentOut.from_model(a) for a in db.scalars(query)]


@router.get("/api/vehicles/{vehicle_id}/assignments", response_model=list[AssignmentOut])
def vehicle_assignments(vehicle_id: int, db: Db, user: CurrentUser) -> list[AssignmentOut]:
    get_vehicle_or_404(db, vehicle_id)
    return _history(db, vehicle_id=vehicle_id)


@router.get("/api/drivers/{driver_id}/assignments", response_model=list[AssignmentOut])
def driver_assignments(driver_id: int, db: Db, user: CurrentUser) -> list[AssignmentOut]:
    get_driver_or_404(db, driver_id)
    return _history(db, driver_id=driver_id)


@router.post(
    "/api/assignments", response_model=AssignmentOut, status_code=status.HTTP_201_CREATED
)
def create_assignment(data: AssignmentCreate, db: Db, user: FleetManager) -> AssignmentOut:
    driver = get_driver_or_404(db, data.driver_id)
    vehicle = get_vehicle_or_404(db, data.vehicle_id)
    try:
        assignment = assign(db, driver, vehicle, data.starts_on or local_today())
    except AssignmentError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    db.commit()
    return AssignmentOut.from_model(assignment)


@router.post("/api/assignments/{assignment_id}/end", response_model=AssignmentOut)
def finish_assignment(
    assignment_id: int, data: AssignmentEnd, db: Db, user: FleetManager
) -> AssignmentOut:
    assignment = db.get(Assignment, assignment_id)
    if assignment is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Asignación no encontrada")
    try:
        end_assignment(assignment, data.ends_on or local_today())
    except AssignmentError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    db.commit()
    return AssignmentOut.from_model(assignment)
