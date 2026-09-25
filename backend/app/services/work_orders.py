"""Ciclo de vida de una orden de trabajo.

    Abierta ──► En curso ──► Completada
       │            │
       └────────────┴──► Cancelada

No se pueden saltar estados ni volver atrás.
"""

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.clock import utcnow
from app.models import WorkOrder

TRANSITIONS: dict[str, set[str]] = {
    "open": {"in_progress", "cancelled"},
    "in_progress": {"completed", "cancelled"},
    "completed": set(),
    "cancelled": set(),
}


class WorkOrderError(ValueError):
    pass


def next_number(db: Session) -> int:
    return (db.scalar(select(func.max(WorkOrder.number))) or 0) + 1


def can_transition(current: str, target: str) -> bool:
    return target in TRANSITIONS.get(current, set())


def transition(db: Session, work_order: WorkOrder, target: str) -> None:
    """Cambia el estado de la orden y el del vehículo.

    Al empezar el trabajo el vehículo queda en taller; al completarla o cancelarla
    vuelve a estar activo, salvo que tenga otra orden en curso.
    """
    if not can_transition(work_order.status, target):
        raise WorkOrderError(
            f"Una orden {LABELS[work_order.status]} no puede pasar a {LABELS[target]}"
        )

    now = utcnow()
    vehicle = work_order.vehicle
    if target == "in_progress":
        work_order.started_at = now
        vehicle.status = "in_shop"
    elif target == "completed":
        work_order.completed_at = now
    elif target == "cancelled":
        work_order.cancelled_at = now
    was_in_progress = work_order.status == "in_progress"
    work_order.status = target

    if was_in_progress and vehicle.status == "in_shop" and not _other_in_progress(db, work_order):
        vehicle.status = "active"


def _other_in_progress(db: Session, work_order: WorkOrder) -> bool:
    return (
        db.scalar(
            select(func.count()).where(
                WorkOrder.vehicle_id == work_order.vehicle_id,
                WorkOrder.status == "in_progress",
                WorkOrder.id != work_order.id,
            )
        )
        > 0
    )


LABELS = {
    "open": "abierta",
    "in_progress": "en curso",
    "completed": "completada",
    "cancelled": "cancelada",
}
