from datetime import date

import pytest

from app import maintenance
from app.models import Vehicle
from tests.conftest import PASSWORD


@pytest.fixture
def vehicle(db) -> Vehicle:
    vehicle = Vehicle(plate="ABC-1234", make="Hino", model="Dutro 300", year=2020,
                      type="light_truck", base="Cuenca", odometer_km=80000, status="active")
    db.add(vehicle)
    db.commit()
    return vehicle


@pytest.fixture
def mechanic(make_user):
    return make_user("taller@rumbo.ec", name="Luis Quezada", role="mechanic")


def create_order(client, vehicle, **extra):
    body = {"vehicle_id": vehicle.id, "description": "Revisar frenos", **extra}
    response = client.post("/api/work-orders", json=body)
    assert response.status_code == 201, response.text
    return response.json()


def test_create_order(client, login, vehicle, mechanic):
    login(role="fleet_manager")

    order = create_order(client, vehicle, priority="high", assignee_id=mechanic.id)

    assert order["code"] == "OT-0001"
    assert order["status"] == "open"
    assert order["assignee_name"] == "Luis Quezada"
    assert order["plate"] == "ABC-1234"


def test_order_must_be_assigned_to_a_mechanic(client, login, vehicle, make_user):
    login(role="fleet_manager")
    manager = make_user("otro@rumbo.ec", role="fleet_manager")

    response = client.post(
        "/api/work-orders",
        json={"vehicle_id": vehicle.id, "description": "x", "assignee_id": manager.id},
    )

    assert response.status_code == 422


def test_invalid_transition_is_rejected(client, login, vehicle):
    login(role="fleet_manager")
    order = create_order(client, vehicle)

    response = client.post(f"/api/work-orders/{order['id']}/transition", json={"to": "completed"})

    assert response.status_code == 409


def test_mechanic_only_sees_their_orders(client, login, vehicle, mechanic, make_user):
    login("jefe@rumbo.ec", role="fleet_manager")
    other = make_user("otro@rumbo.ec", role="mechanic")
    mine = create_order(client, vehicle, assignee_id=mechanic.id)
    theirs = create_order(client, vehicle, assignee_id=other.id)
    client.cookies.clear()
    client.post("/api/auth/login", json={"email": "taller@rumbo.ec", "password": PASSWORD})

    listed = client.get("/api/work-orders").json()["items"]

    assert [o["id"] for o in listed] == [mine["id"]]
    assert client.get(f"/api/work-orders/{theirs['id']}").status_code == 404


def test_list_is_paginated_newest_first(client, login, vehicle):
    login("jefe@rumbo.ec", role="fleet_manager")
    orders = [create_order(client, vehicle) for _ in range(3)]

    page = client.get("/api/work-orders", params={"page_size": 2}).json()
    rest = client.get("/api/work-orders", params={"page_size": 2, "page": 2}).json()

    assert page["total"] == 3
    assert [o["id"] for o in page["items"]] == [orders[2]["id"], orders[1]["id"]]
    assert [o["id"] for o in rest["items"]] == [orders[0]["id"]]


def test_mechanic_works_their_order_but_cannot_cancel_it(client, login, vehicle, mechanic):
    login("jefe@rumbo.ec", role="fleet_manager")
    order = create_order(client, vehicle, assignee_id=mechanic.id)
    client.cookies.clear()
    client.post("/api/auth/login", json={"email": "taller@rumbo.ec", "password": PASSWORD})
    url = f"/api/work-orders/{order['id']}"

    started = client.post(f"{url}/transition", json={"to": "in_progress"})
    costs = client.patch(url, json={"labor_usd": "45.00", "parts_usd": "120.50"})
    reassign = client.patch(url, json={"assignee_id": None})
    cancel = client.post(f"{url}/transition", json={"to": "cancelled"})

    assert started.json()["status"] == "in_progress"
    assert costs.json()["total_usd"] == "165.50"
    assert reassign.status_code == 403
    assert cancel.status_code == 403


def test_completing_an_order_with_a_plan_registers_the_maintenance(client, login, vehicle):
    login(role="fleet_manager")
    repo = maintenance.MaintenanceRepository()
    plan_id = repo.insert_plan(vehicle.id, "brakes", 20000, 6, "2026-03-01", 70000)
    repo.close()
    order = create_order(client, vehicle, plan_id=plan_id)
    url = f"/api/work-orders/{order['id']}"
    client.post(f"{url}/transition", json={"to": "in_progress"})
    client.patch(url, json={"labor_usd": "60", "parts_usd": "180"})

    client.post(f"{url}/transition", json={"to": "completed", "odometer_km": 80500})

    records = client.get(f"/api/maintenance/vehicles/{vehicle.id}/records").json()
    assert len(records) == 1
    assert records[0]["cost_usd"] == "240.00"
    assert records[0]["odometer_km"] == 80500
    assert records[0]["notes"].startswith("OT-0001")
    plans = client.get(f"/api/maintenance/vehicles/{vehicle.id}/plans").json()
    assert plans[0]["last_done_km"] == 80500
    assert plans[0]["last_done_on"] <= date.today().isoformat()


def test_plan_must_belong_to_the_vehicle(client, login, vehicle, db):
    login(role="fleet_manager")
    other = Vehicle(plate="XYZ-9999", make="Hino", model="Dutro 300", year=2020,
                    type="light_truck", base="Cuenca", odometer_km=1000)
    db.add(other)
    db.commit()
    repo = maintenance.MaintenanceRepository()
    plan_id = repo.insert_plan(other.id, "oil", 7000, 4, "2026-03-01", 500)
    repo.close()

    response = client.post(
        "/api/work-orders",
        json={"vehicle_id": vehicle.id, "description": "Aceite", "plan_id": plan_id},
    )

    assert response.status_code == 422


def test_closed_orders_cannot_be_edited(client, login, vehicle):
    login(role="fleet_manager")
    order = create_order(client, vehicle)
    client.post(f"/api/work-orders/{order['id']}/transition", json={"to": "cancelled"})

    response = client.patch(f"/api/work-orders/{order['id']}", json={"priority": "low"})

    assert response.status_code == 409
