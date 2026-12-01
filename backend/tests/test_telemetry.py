from datetime import timedelta

import pytest

from app.clock import utcnow
from app.config import settings
from app.models import Trip, TripEvent, TripPosition

KEY = {"X-Device-Key": settings.device_key}


@pytest.fixture
def depart(client):
    def _depart(vehicle_id: int, destination: str = "Guayaquil"):
        return client.post(
            "/api/telemetry/departures",
            json={"vehicle_id": vehicle_id, "destination": destination},
            headers=KEY,
        )

    return _depart


def test_without_the_device_key_nothing_gets_in(client):
    assert client.get("/api/telemetry/state").status_code == 401
    wrong = {"X-Device-Key": "otra"}
    assert client.get("/api/telemetry/state", headers=wrong).status_code == 401


def test_a_departure_opens_the_trip_with_its_driver_and_cargo(client, db, on_duty, depart):
    vehicle, driver = on_duty()

    response = depart(vehicle.id, "Guayaquil")

    assert response.status_code == 201
    trip = response.json()
    assert (trip["origin"], trip["destination"]) == ("Cuenca", "Guayaquil")
    assert trip["driver_name"] == driver.full_name
    assert trip["cargo"] and trip["client"] and 0 < trip["weight_kg"] <= 12_000
    assert trip["km_total"] == 195
    event = db.query(TripEvent).one()
    assert (event.kind, event.place) == ("departed", "Cuenca")


def test_the_next_departure_leaves_from_where_the_last_trip_ended(client, on_duty, depart):
    vehicle, _ = on_duty()
    trip = depart(vehicle.id, "Machala").json()
    client.post("/api/telemetry/arrivals", json={"trip_id": trip["id"]}, headers=KEY)

    again = depart(vehicle.id, "Cuenca")

    assert again.status_code == 201
    assert again.json()["origin"] == "Machala"


def test_no_departure_without_a_road(on_duty, depart):
    vehicle, _ = on_duty()

    response = depart(vehicle.id, "Cuenca")

    assert response.status_code == 409


def test_no_departure_without_a_driver_today(db, on_duty, depart):
    vehicle, _ = on_duty()
    for assignment in vehicle_assignments(db, vehicle.id):
        db.delete(assignment)
    db.commit()

    response = depart(vehicle.id, "Loja")

    assert response.status_code == 409
    assert "conductor" in response.json()["detail"]


def test_a_truck_on_the_road_cannot_leave_again(on_duty, depart):
    vehicle, _ = on_duty()
    depart(vehicle.id, "Loja")

    assert depart(vehicle.id, "Azogues").status_code == 409


def test_positions_are_stored_and_never_in_the_future(client, db, on_duty, depart):
    vehicle, _ = on_duty()
    trip = depart(vehicle.id).json()

    response = client.post(
        "/api/telemetry/positions",
        json={
            "trip_id": trip["id"],
            "lat": -2.8,
            "lon": -79.2,
            "km": 40.5,
            "speed_kmh": 52,
            "recorded_at": (utcnow() + timedelta(hours=3)).isoformat(),
        },
        headers=KEY,
    )

    assert response.status_code == 204
    position = db.query(TripPosition).one()
    assert position.km == 40.5
    assert position.recorded_at <= utcnow()


def test_an_incident_stays_open_until_cleared(client, on_duty, depart):
    vehicle, _ = on_duty()
    trip = depart(vehicle.id).json()

    incident = client.post(
        "/api/telemetry/events",
        json={
            "trip_id": trip["id"],
            "kind": "incident",
            "place": "Molleturo",
            "detail": "Derrumbe",
            "delay_minutes": 25,
        },
        headers=KEY,
    ).json()

    state = client.get("/api/telemetry/state", headers=KEY).json()
    assert state["trips"][0]["incidents"][0]["id"] == incident["id"]
    assert incident["message"] == "ABC-1234 reporta derrumbe cerca de Molleturo, +25 min"

    cleared = client.post(
        "/api/telemetry/events",
        json={"trip_id": trip["id"], "kind": "incident_cleared", "incident_id": incident["id"]},
        headers=KEY,
    )
    assert cleared.status_code == 201
    assert cleared.json()["message"] == "ABC-1234: se despejó derrumbe cerca de Molleturo"
    state = client.get("/api/telemetry/state", headers=KEY).json()
    assert state["trips"][0]["incidents"] == []

    again = client.post(
        "/api/telemetry/events",
        json={"trip_id": trip["id"], "kind": "incident_cleared", "incident_id": incident["id"]},
        headers=KEY,
    )
    assert again.status_code == 409


def test_another_trips_incident_cannot_be_cleared(client, on_duty, depart):
    first, _ = on_duty()
    second, _ = on_duty(plate="XYZ-9876", cedula="0102030405")
    trip = depart(first.id).json()
    other = depart(second.id, "Loja").json()
    incident = client.post(
        "/api/telemetry/events",
        json={"trip_id": trip["id"], "kind": "incident", "detail": "Neblina"},
        headers=KEY,
    ).json()

    response = client.post(
        "/api/telemetry/events",
        json={"trip_id": other["id"], "kind": "incident_cleared", "incident_id": incident["id"]},
        headers=KEY,
    )

    assert response.status_code == 404


def test_arrival_closes_the_trip_and_its_incidents(client, db, on_duty, depart):
    vehicle, _ = on_duty()
    trip = depart(vehicle.id, "Azogues").json()
    client.post(
        "/api/telemetry/events",
        json={"trip_id": trip["id"], "kind": "incident", "detail": "Control policial"},
        headers=KEY,
    )

    response = client.post("/api/telemetry/arrivals", json={"trip_id": trip["id"]}, headers=KEY)

    assert response.status_code == 200
    assert response.json()["message"].startswith("ABC-1234 llegó a Azogues · 33 km en")
    db.expire_all()
    closed = db.get(Trip, trip["id"])
    assert closed.end_km == 120_033
    assert closed.vehicle.odometer_km == 120_033
    incident = db.query(TripEvent).filter_by(kind="incident").one()
    assert incident.cleared_at is not None
    assert client.post(
        "/api/telemetry/arrivals", json={"trip_id": trip["id"]}, headers=KEY
    ).status_code == 409


def test_positions_of_trips_that_ended_long_ago_are_pruned(client, db, on_duty, depart):
    vehicle, _ = on_duty()
    other, _ = on_duty(plate="XYZ-9876", cedula="0102030405")
    old = depart(vehicle.id, "Azogues").json()
    client.post(
        "/api/telemetry/positions",
        json={"trip_id": old["id"], "lat": -2.8, "lon": -78.9, "km": 10},
        headers=KEY,
    )
    client.post("/api/telemetry/arrivals", json={"trip_id": old["id"]}, headers=KEY)
    trip = db.get(Trip, old["id"])
    trip.departed_at -= timedelta(days=3)
    trip.arrived_at -= timedelta(days=3)
    db.commit()

    recent = depart(other.id, "Paute").json()
    client.post("/api/telemetry/arrivals", json={"trip_id": recent["id"]}, headers=KEY)

    assert db.query(TripPosition).count() == 0


def test_state_lists_idle_vehicles_where_they_are(client, on_duty, depart):
    vehicle, _ = on_duty()
    trip = depart(vehicle.id, "Loja").json()
    client.post("/api/telemetry/arrivals", json={"trip_id": trip["id"]}, headers=KEY)

    state = client.get("/api/telemetry/state", headers=KEY).json()

    assert state["trips"] == []
    idle = state["vehicles"][0]
    assert (idle["city"], idle["has_driver"]) == ("Loja", True)
    assert idle["last_arrived_at"] is not None


def vehicle_assignments(db, vehicle_id):
    from app.models import Assignment

    return db.query(Assignment).filter_by(vehicle_id=vehicle_id).all()


def test_the_device_api_is_not_redirected_from_bare_localhost():
    from fastapi.testclient import TestClient

    from app.main import app

    local = TestClient(app, base_url="http://127.0.0.1:8000")

    assert local.get("/api/health", follow_redirects=False).status_code == 307
    response = local.get("/api/telemetry/state", headers=KEY, follow_redirects=False)
    assert response.status_code == 200
