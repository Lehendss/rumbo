from datetime import date

import pytest

from app.models import Driver, Vehicle


@pytest.fixture
def manager(login):
    return login(role="fleet_manager")


@pytest.fixture
def make_vehicle(db):
    def _make_vehicle(plate="ABC-1234", type="light_truck", status="active") -> Vehicle:
        vehicle = Vehicle(
            plate=plate,
            make="Chevrolet",
            model="NPR",
            year=2020,
            type=type,
            base="Cuenca",
            odometer_km=100000,
            status=status,
        )
        db.add(vehicle)
        db.commit()
        return vehicle

    return _make_vehicle


@pytest.fixture
def make_driver(db):
    def _make_driver(cedula="0103456786", license_type="C", active=True) -> Driver:
        driver = Driver(
            first_name="Marco",
            last_name="Pesántez",
            cedula=cedula,
            license_type=license_type,
            license_expires_on=date(2030, 1, 1),
            base="Cuenca",
            active=active,
        )
        db.add(driver)
        db.commit()
        return driver

    return _make_driver


def assign(client, driver, vehicle, starts_on="2026-08-01"):
    return client.post(
        "/api/assignments",
        json={"driver_id": driver.id, "vehicle_id": vehicle.id, "starts_on": starts_on},
    )


def test_assign_a_driver(client, manager, make_driver, make_vehicle):
    driver, vehicle = make_driver(), make_vehicle()

    response = assign(client, driver, vehicle)

    assert response.status_code == 201
    body = response.json()
    assert body["driver_name"] == "Marco Pesántez"
    assert body["plate"] == "ABC-1234"
    assert body["ends_on"] is None


def test_new_driver_closes_the_previous_assignment(client, manager, make_driver, make_vehicle):
    vehicle = make_vehicle()
    first, second = make_driver("0103456786"), make_driver("0908765431")
    assign(client, first, vehicle, "2026-08-01")

    assign(client, second, vehicle, "2026-08-15")

    history = client.get(f"/api/vehicles/{vehicle.id}/assignments").json()
    assert [(a["driver_id"], a["ends_on"]) for a in history] == [
        (second.id, None),
        (first.id, "2026-08-15"),
    ]


def test_driver_cannot_have_two_vehicles(client, manager, make_driver, make_vehicle):
    driver = make_driver()
    assign(client, driver, make_vehicle("ABC-1234"))

    response = assign(client, driver, make_vehicle("ABC-5678"))

    assert response.status_code == 409
    assert "ABC-1234" in response.json()["detail"]


def test_heavy_truck_requires_license_e(client, manager, make_driver, make_vehicle):
    truck = make_vehicle(type="heavy_truck")

    with_c = assign(client, make_driver("0103456786", license_type="C"), truck)
    with_e = assign(client, make_driver("0908765431", license_type="E"), truck)

    assert with_c.status_code == 409
    assert with_c.json()["detail"] == "Un camión pesado requiere licencia tipo E"
    assert with_e.status_code == 201


def test_inactive_driver_cannot_be_assigned(client, manager, make_driver, make_vehicle):
    response = assign(client, make_driver(active=False), make_vehicle())

    assert response.status_code == 409


def test_retired_vehicle_cannot_be_assigned(client, manager, make_driver, make_vehicle):
    response = assign(client, make_driver(), make_vehicle(status="retired"))

    assert response.status_code == 409


def test_cannot_start_before_the_current_assignment(client, manager, make_driver, make_vehicle):
    vehicle = make_vehicle()
    assign(client, make_driver("0103456786"), vehicle, "2026-08-10")

    response = assign(client, make_driver("0908765431"), vehicle, "2026-08-01")

    assert response.status_code == 409


def test_end_an_assignment(client, manager, make_driver, make_vehicle):
    driver, vehicle = make_driver(), make_vehicle()
    assignment_id = assign(client, driver, vehicle, "2026-08-01").json()["id"]

    response = client.post(f"/api/assignments/{assignment_id}/end", json={"ends_on": "2026-08-20"})

    assert response.json()["ends_on"] == "2026-08-20"
    # Ya libre: se le puede asignar otro vehículo.
    assert assign(client, driver, make_vehicle("ABC-5678"), "2026-08-21").status_code == 201


def test_driver_history(client, manager, make_driver, make_vehicle):
    driver = make_driver()
    first_id = assign(client, driver, make_vehicle("ABC-1234"), "2026-08-01").json()["id"]
    client.post(f"/api/assignments/{first_id}/end", json={"ends_on": "2026-08-05"})
    assign(client, driver, make_vehicle("ABC-5678"), "2026-08-06")

    history = client.get(f"/api/drivers/{driver.id}/assignments").json()

    assert [a["plate"] for a in history] == ["ABC-5678", "ABC-1234"]


def test_mechanic_cannot_assign(client, login, make_driver, make_vehicle):
    login(role="mechanic")

    assert assign(client, make_driver(), make_vehicle()).status_code == 403


def test_on_a_handover_day_the_new_driver_is_the_one_assigned(db, make_driver, make_vehicle):
    from app.services.assignments import assign as assign_driver
    from app.services.assignments import assignment_on

    vehicle = make_vehicle()
    first, second = make_driver("0103456786"), make_driver("0908765431")
    assign_driver(db, first, vehicle, date(2026, 10, 1))
    db.commit()
    assign_driver(db, second, vehicle, date(2026, 10, 9))
    db.commit()

    assert assignment_on(db, vehicle.id, date(2026, 10, 9)).driver_id == second.id
    assert assignment_on(db, vehicle.id, date(2026, 10, 8)).driver_id == first.id
