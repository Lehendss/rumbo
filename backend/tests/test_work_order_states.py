from datetime import date

import pytest

from app.models import Vehicle, WorkOrder
from app.services.work_orders import WorkOrderError, can_transition, next_number, transition


@pytest.mark.parametrize(
    ("current", "target", "allowed"),
    [
        ("open", "in_progress", True),
        ("open", "cancelled", True),
        ("open", "completed", False),
        ("in_progress", "completed", True),
        ("in_progress", "cancelled", True),
        ("in_progress", "open", False),
        ("completed", "open", False),
        ("completed", "in_progress", False),
        ("completed", "cancelled", False),
        ("cancelled", "open", False),
        ("cancelled", "in_progress", False),
    ],
)
def test_allowed_transitions(current, target, allowed):
    assert can_transition(current, target) is allowed


@pytest.fixture
def vehicle(db) -> Vehicle:
    vehicle = Vehicle(plate="ABC-1234", make="Hino", model="Dutro 300", year=2020,
                      type="light_truck", base="Cuenca", odometer_km=80000, status="active")
    db.add(vehicle)
    db.commit()
    return vehicle


def make_order(db, vehicle, status="open") -> WorkOrder:
    order = WorkOrder(number=next_number(db), vehicle=vehicle, description="Frenos", status=status)
    db.add(order)
    db.commit()
    return order


def test_numbers_are_correlative(db, vehicle):
    first = make_order(db, vehicle)
    second = make_order(db, vehicle)

    assert (first.number, second.number) == (1, 2)
    assert second.code == "OT-0002"


def test_starting_puts_the_vehicle_in_the_shop(db, vehicle):
    order = make_order(db, vehicle)

    transition(db, order, "in_progress")

    assert order.status == "in_progress"
    assert order.started_at is not None
    assert vehicle.status == "in_shop"


@pytest.mark.parametrize("target", ["completed", "cancelled"])
def test_finishing_returns_the_vehicle_to_active(db, vehicle, target):
    order = make_order(db, vehicle)
    transition(db, order, "in_progress")

    transition(db, order, target)

    assert order.status == target
    assert vehicle.status == "active"


def test_vehicle_stays_in_shop_while_another_order_is_in_progress(db, vehicle):
    brakes, clutch = make_order(db, vehicle), make_order(db, vehicle)
    transition(db, brakes, "in_progress")
    transition(db, clutch, "in_progress")
    db.commit()

    transition(db, brakes, "completed")

    assert vehicle.status == "in_shop"


def test_cancelling_an_open_order_does_not_touch_the_vehicle(db, vehicle):
    vehicle.status = "out_of_service"
    order = make_order(db, vehicle)

    transition(db, order, "cancelled")

    assert vehicle.status == "out_of_service"


def test_cannot_skip_states(db, vehicle):
    order = make_order(db, vehicle)

    with pytest.raises(WorkOrderError, match="abierta no puede pasar a completada"):
        transition(db, order, "completed")


def test_cannot_go_back(db, vehicle):
    order = make_order(db, vehicle, status="completed")

    with pytest.raises(WorkOrderError):
        transition(db, order, "in_progress")


def test_dates_are_recorded(db, vehicle):
    order = make_order(db, vehicle)
    transition(db, order, "in_progress")
    transition(db, order, "completed")

    assert order.completed_at.date() >= date(2026, 1, 1)
    assert order.cancelled_at is None
