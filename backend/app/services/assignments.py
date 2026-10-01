"""Reglas para asignar conductores a vehículos.

- Un vehículo tiene a lo sumo un conductor vigente, y un conductor a lo sumo un vehículo.
- Asignar un conductor nuevo cierra la asignación anterior del vehículo.
- Un camión pesado solo se asigna a conductores con licencia tipo E.
"""

from datetime import date

from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from app.models import Assignment, Driver, Vehicle


class AssignmentError(ValueError):
    pass


def current_assignment(
    db: Session, *, vehicle_id: int | None = None, driver_id: int | None = None
) -> Assignment | None:
    """La asignación vigente (sin fecha de fin) del vehículo o del conductor."""
    query = select(Assignment).where(Assignment.ends_on.is_(None))
    if vehicle_id is not None:
        query = query.where(Assignment.vehicle_id == vehicle_id)
    if driver_id is not None:
        query = query.where(Assignment.driver_id == driver_id)
    return db.scalars(query).first()


def assignment_on(db: Session, vehicle_id: int, day: date) -> Assignment | None:
    """La asignación del vehículo vigente en esa fecha.

    El día del relevo la anterior termina y la nueva empieza: manda la nueva.
    """
    return db.scalars(
        select(Assignment)
        .where(
            Assignment.vehicle_id == vehicle_id,
            Assignment.starts_on <= day,
            or_(Assignment.ends_on.is_(None), Assignment.ends_on >= day),
        )
        .order_by(Assignment.starts_on.desc(), Assignment.id.desc())
    ).first()


def assign(db: Session, driver: Driver, vehicle: Vehicle, starts_on: date) -> Assignment:
    if not driver.active:
        raise AssignmentError("El conductor está inactivo")
    if vehicle.status == "retired":
        raise AssignmentError("El vehículo está dado de baja")
    if vehicle.type == "heavy_truck" and driver.license_type != "E":
        raise AssignmentError("Un camión pesado requiere licencia tipo E")

    driver_current = current_assignment(db, driver_id=driver.id)
    if driver_current is not None:
        if driver_current.vehicle_id == vehicle.id:
            raise AssignmentError("El conductor ya está asignado a este vehículo")
        raise AssignmentError(
            f"El conductor ya está asignado al vehículo {driver_current.vehicle.plate}"
        )

    vehicle_current = current_assignment(db, vehicle_id=vehicle.id)
    if vehicle_current is not None:
        if starts_on < vehicle_current.starts_on:
            raise AssignmentError("La fecha es anterior a la asignación vigente del vehículo")
        vehicle_current.ends_on = starts_on

    assignment = Assignment(driver=driver, vehicle=vehicle, starts_on=starts_on)
    db.add(assignment)
    return assignment


def end_assignment(assignment: Assignment, ends_on: date) -> None:
    if assignment.ends_on is not None:
        raise AssignmentError("La asignación ya terminó")
    if ends_on < assignment.starts_on:
        raise AssignmentError("La fecha de fin es anterior al inicio")
    assignment.ends_on = ends_on
