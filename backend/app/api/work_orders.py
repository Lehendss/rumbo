from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import maintenance
from app.api.vehicles import get_vehicle_or_404
from app.auth import CurrentUser, FleetManager
from app.clock import local_today
from app.db import get_db
from app.models import MaintenancePlan, User, WorkOrder
from app.schemas.work_order import (
    MechanicOut,
    WorkOrderCreate,
    WorkOrderOut,
    WorkOrderPage,
    WorkOrderStatus,
    WorkOrderTransition,
    WorkOrderUpdate,
)
from app.services.work_orders import WorkOrderError, next_number, transition

router = APIRouter(prefix="/api/work-orders", tags=["work orders"])

Db = Annotated[Session, Depends(get_db)]

MANAGERS = ("admin", "fleet_manager")
# Lo que un mecánico puede cambiar en sus propias órdenes.
MECHANIC_FIELDS = {"labor_usd", "parts_usd"}


def _get_order(db: Session, order_id: int, user: User) -> WorkOrder:
    order = db.get(WorkOrder, order_id)
    # Un mecánico solo ve las órdenes que tiene asignadas.
    if order is None or (user.role == "mechanic" and order.assignee_id != user.id):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Orden de trabajo no encontrada")
    return order


def _check_assignee(db: Session, assignee_id: int | None) -> None:
    if assignee_id is None:
        return
    assignee = db.get(User, assignee_id)
    if assignee is None or assignee.role != "mechanic" or not assignee.active:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "La orden se asigna a un mecánico activo"
        )


def _check_plan(db: Session, plan_id: int | None, vehicle_id: int) -> None:
    if plan_id is None:
        return
    plan = db.get(MaintenancePlan, plan_id)
    if plan is None or plan.vehicle_id != vehicle_id:
        raise HTTPException(
            status.HTTP_422_UNPROCESSABLE_CONTENT, "El plan no corresponde a este vehículo"
        )


@router.get("/mechanics", response_model=list[MechanicOut])
def list_mechanics(db: Db, user: FleetManager) -> list[User]:
    return list(
        db.scalars(select(User).where(User.role == "mechanic", User.active).order_by(User.name))
    )


@router.get("", response_model=WorkOrderPage)
def list_work_orders(
    db: Db,
    user: CurrentUser,
    order_status: Annotated[WorkOrderStatus | None, Query(alias="status")] = None,
    vehicle_id: int | None = None,
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 10,
) -> dict:
    query = select(WorkOrder)
    if user.role == "mechanic":
        query = query.where(WorkOrder.assignee_id == user.id)
    if order_status:
        query = query.where(WorkOrder.status == order_status)
    if vehicle_id:
        query = query.where(WorkOrder.vehicle_id == vehicle_id)

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    orders = db.scalars(
        query.order_by(WorkOrder.number.desc()).offset((page - 1) * page_size).limit(page_size)
    )
    return {
        "items": [WorkOrderOut.from_model(o) for o in orders],
        "total": total,
        "page": page,
        "page_size": page_size,
    }


@router.post("", response_model=WorkOrderOut, status_code=status.HTTP_201_CREATED)
def create_work_order(data: WorkOrderCreate, db: Db, user: FleetManager) -> WorkOrderOut:
    vehicle = get_vehicle_or_404(db, data.vehicle_id)
    if vehicle.status == "retired":
        raise HTTPException(status.HTTP_409_CONFLICT, "El vehículo está dado de baja")
    _check_assignee(db, data.assignee_id)
    _check_plan(db, data.plan_id, vehicle.id)
    order = WorkOrder(number=next_number(db), **data.model_dump())
    db.add(order)
    db.commit()
    return WorkOrderOut.from_model(order)


@router.get("/{order_id}", response_model=WorkOrderOut)
def get_work_order(order_id: int, db: Db, user: CurrentUser) -> WorkOrderOut:
    return WorkOrderOut.from_model(_get_order(db, order_id, user))


@router.patch("/{order_id}", response_model=WorkOrderOut)
def update_work_order(
    order_id: int, data: WorkOrderUpdate, db: Db, user: CurrentUser
) -> WorkOrderOut:
    order = _get_order(db, order_id, user)
    changes = data.model_dump(exclude_unset=True)
    if user.role not in MANAGERS and not set(changes) <= MECHANIC_FIELDS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo puede registrar los costos")
    if order.status in ("completed", "cancelled"):
        raise HTTPException(status.HTTP_409_CONFLICT, "La orden ya está cerrada")
    if "assignee_id" in changes:
        _check_assignee(db, changes["assignee_id"])
    if "plan_id" in changes:
        _check_plan(db, changes["plan_id"], order.vehicle_id)
    for field, value in changes.items():
        setattr(order, field, value)
    db.commit()
    return WorkOrderOut.from_model(order)


@router.post("/{order_id}/transition", response_model=WorkOrderOut)
def change_status(
    order_id: int, data: WorkOrderTransition, db: Db, user: CurrentUser
) -> WorkOrderOut:
    order = _get_order(db, order_id, user)
    if data.to == "cancelled" and user.role not in MANAGERS:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Solo el jefe de flota cancela órdenes")
    try:
        transition(db, order, data.to)
    except WorkOrderError as error:
        raise HTTPException(status.HTTP_409_CONFLICT, str(error)) from error
    db.commit()

    if data.to == "completed" and order.plan_id is not None:
        # La orden cumple un plan de mantenimiento: queda registrado y el plan se reinicia.
        maintenance.register_record(
            order.plan_id,
            local_today(),
            data.odometer_km if data.odometer_km is not None else order.vehicle.odometer_km,
            "Taller interno",
            order.labor_usd + order.parts_usd,
            f"{order.code}: {order.description}",
        )
        db.refresh(order.vehicle)
    return WorkOrderOut.from_model(order)
