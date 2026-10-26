from datetime import date

import pytest

from app.models import Assignment, Driver, Vehicle


@pytest.fixture
def fleet(db):
    vehicles = [
        Vehicle(plate="ABC-1001", make="Hino", model="Dutro 300", year=2020, type="light_truck",
                base="Cuenca", odometer_km=50000, status="active"),
        Vehicle(plate="ABC-1002", make="Hino", model="Dutro 300", year=2020, type="light_truck",
                base="Cuenca", odometer_km=50000, status="active"),
        Vehicle(plate="ABC-1003", make="Hino", model="Dutro 300", year=2020, type="light_truck",
                base="Cuenca", odometer_km=50000, status="in_shop"),
        Vehicle(plate="ABC-1004", make="Hino", model="Dutro 300", year=2012, type="light_truck",
                base="Cuenca", odometer_km=50000, status="retired"),
    ]
    driver = Driver(first_name="Marco", last_name="Pesántez", cedula="0103456786",
                    license_type="C", license_expires_on=date(2030, 1, 1), base="Cuenca")
    db.add_all([*vehicles, driver])
    db.flush()
    db.add(Assignment(driver_id=driver.id, vehicle_id=vehicles[0].id, starts_on=date(2026, 8, 1)))
    db.commit()
    return vehicles


def test_counts_vehicles_by_status(client, login, fleet):
    login(role="fleet_manager")

    data = client.get("/api/dashboard").json()

    assert data["vehicles_by_status"] == {"active": 2, "in_shop": 1, "retired": 1}


def test_lists_working_vehicles_without_driver(client, login, fleet):
    login(role="fleet_manager")

    data = client.get("/api/dashboard").json()

    assert [v["plate"] for v in data["vehicles_without_driver"]] == ["ABC-1002", "ABC-1003"]


def test_mechanic_only_sees_maintenance(client, login, fleet):
    login(role="mechanic")

    data = client.get("/api/dashboard").json()

    assert set(data) == {"maintenance"}


def test_reports_the_due_soon_threshold(client, login):
    login(role="mechanic")

    data = client.get("/api/dashboard").json()

    assert data["maintenance"]["due_soon_days"] == 15
    assert data["maintenance"]["due_soon_km"] == 1000
