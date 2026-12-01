import random
from datetime import timedelta

import pytest

from app.config import settings
from app.models import Trip, TripEvent, TripPosition
from app.services import roads
from app.simulator import ApiError, Simulator

KEY = {"X-Device-Key": settings.device_key}


class InProcessApi:
    """La API de verdad, sin red: el simulador le habla con el cliente de pruebas."""

    def __init__(self, client) -> None:
        self.client = client

    def call(self, method: str, path: str, payload: dict | None = None):
        response = self.client.request(
            method, f"/api/telemetry{path}", json=payload, headers=KEY
        )
        if response.status_code >= 400:
            raise ApiError(response.status_code, response.json().get("detail", ""))
        return response.json() if response.content else None


@pytest.fixture
def simulator(client):
    def _simulator(speed: float = 60, seed: int = 1) -> Simulator:
        sim = Simulator(api=InProcessApi(client), speed=speed, rng=random.Random(seed))
        sim.refresh()
        return sim

    return _simulator


def test_segment_speeds_add_up_to_the_road_time(simulator):
    sim = simulator()
    for road in roads.roads():
        speeds = sim.segment_speeds(road)
        hours = sum(
            (b.km - a.km) / s
            for a, b, s in zip(road.points, road.points[1:], speeds, strict=False)
        )
        assert hours == pytest.approx(road.hours)
        assert len(speeds) == len(road.points) - 1


def test_a_truck_departs_drives_the_road_and_arrives(simulator, db, on_duty):
    vehicle, _ = on_duty()
    sim = simulator()
    sim.next_target = 1
    assert vehicle.id in sim.idle

    while not sim.runs:
        sim.maybe_depart(seconds=600)
    [run] = sim.runs.values()
    trip_id = run.trip_id

    for _ in range(400):
        if trip_id not in sim.runs:
            break
        sim.runs[trip_id].incident = None  # sin incidentes: que llegue en la prueba
        sim.advance(sim.runs[trip_id], seconds=120)

    trip = db.get(Trip, trip_id)
    db.refresh(trip)
    assert trip.arrived_at is not None
    kinds = [e.kind for e in db.query(TripEvent).filter_by(trip_id=trip_id)]
    assert kinds[0] == "departed" and kinds[-1] == "arrived"
    passed = len(run.road.points) - 2
    assert kinds.count("passed") == passed
    assert db.query(TripPosition).filter_by(trip_id=trip_id).count() > 3
    assert sim.idle[vehicle.id].city == run.road.destination


def test_a_seeded_trip_without_positions_is_resumed_mid_road(client, db, on_duty, simulator):
    vehicle, _ = on_duty()
    trip = client.post(
        "/api/telemetry/departures",
        json={"vehicle_id": vehicle.id, "destination": "Guayaquil"},
        headers=KEY,
    ).json()
    model = db.get(Trip, trip["id"])
    model.departed_at -= timedelta(hours=2)
    db.commit()

    sim = simulator()

    run = sim.runs[trip["id"]]
    assert 95 <= run.km <= 100
    assert run.base == "Cuenca"


def test_incidents_happen_and_clear(simulator, db, on_duty, client):
    vehicle, _ = on_duty()
    client.post(
        "/api/telemetry/departures",
        json={"vehicle_id": vehicle.id, "destination": "Loja"},
        headers=KEY,
    )
    sim = simulator(seed=4)
    [run] = sim.runs.values()

    for _ in range(2000):
        sim.roll_incident(run, run.km, run.km + 50)
        if run.incident:
            break
    assert run.incident is not None
    sim.started_at += timedelta(hours=2)  # pasa el tiempo: el incidente se despeja
    sim.advance(run, seconds=10)

    incident = db.query(TripEvent).filter_by(kind="incident").first()
    db.refresh(incident)
    assert incident.cleared_at is not None
    assert db.query(TripEvent).filter_by(kind="incident_cleared").count() == 1


def test_away_from_base_a_truck_mostly_heads_home(simulator, on_duty):
    on_duty()
    sim = simulator(seed=9)
    vehicle = next(iter(sim.idle.values()))
    vehicle.city = "Loja"

    picks = [sim.pick_destination(vehicle) for _ in range(50)]

    assert picks.count("Cuenca") == 50  # de Loja solo hay carretera a Cuenca
    vehicle.city = "Machala"
    picks = [sim.pick_destination(vehicle) for _ in range(200)]
    assert picks.count("Cuenca") > 150


def test_no_departures_at_night_in_real_time(simulator, on_duty):
    on_duty()
    sim = simulator(speed=1)
    sim.started_at = sim.started_at.replace(hour=5, minute=0)  # 00:00 en Ecuador

    assert not sim.in_service_hours()
    sim.speed = 30
    assert sim.in_service_hours()
