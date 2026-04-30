import pytest

from app.models import Vehicle

VEHICLE = {
    "plate": "ABC-1234",
    "make": "Hino",
    "model": "Dutro 300",
    "year": 2021,
    "type": "light_truck",
    "base": "Guayaquil",
    "odometer_km": 90000,
}


@pytest.fixture
def vehicle(db) -> Vehicle:
    vehicle = Vehicle(**VEHICLE)
    db.add(vehicle)
    db.commit()
    return vehicle


def test_me_includes_the_role(client, login):
    login(role="mechanic")

    assert client.get("/api/auth/me").json()["role"] == "mechanic"


@pytest.mark.parametrize("role", ["admin", "fleet_manager"])
def test_admins_and_fleet_managers_can_create_vehicles(client, login, role):
    login(role=role)

    assert client.post("/api/vehicles", json=VEHICLE).status_code == 201


def test_mechanic_cannot_create_vehicles(client, login):
    login(role="mechanic")

    response = client.post("/api/vehicles", json=VEHICLE)

    assert response.status_code == 403
    assert response.json()["detail"] == "No tiene permiso para esta acción"


def test_mechanic_can_list_vehicles(client, login, vehicle):
    login(role="mechanic")

    assert client.get("/api/vehicles").status_code == 200


def test_mechanic_cannot_create_maintenance_plans(client, login, vehicle):
    login(role="mechanic")

    response = client.post(
        f"/api/maintenance/vehicles/{vehicle.id}/plans", json={"kind": "oil", "interval_km": 5000}
    )

    assert response.status_code == 403


def test_mechanic_can_register_maintenance(client, login, vehicle):
    login(role="mechanic")
    plan_id = _create_plan(vehicle)

    response = client.post(
        "/api/maintenance/records",
        json={
            "plan_id": plan_id,
            "performed_on": "2026-04-20",
            "odometer_km": 91000,
            "shop": "Taller interno",
            "cost_usd": 85,
        },
    )

    assert response.status_code == 201


def _create_plan(vehicle: Vehicle) -> int:
    from app.maintenance import MaintenanceRepository

    repo = MaintenanceRepository()
    try:
        return repo.insert_plan(vehicle.id, "oil", 5000, None, "2026-01-01", 85000)
    finally:
        repo.close()
