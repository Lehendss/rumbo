from datetime import UTC, datetime, timedelta

import pytest

from app.config import settings
from app.services import simulation
from app.services.simulation import SimulationControl
from app.simulator import requested_speed

NOW = datetime(2026, 12, 4, 15, 0, tzinfo=UTC)
KEY = {"X-Device-Key": settings.device_key}


@pytest.fixture(autouse=True)
def fresh_control(monkeypatch):
    # El control vive en memoria del proceso: cada prueba arranca sin aceleración.
    monkeypatch.setattr(simulation, "control", SimulationControl())


def test_a_boost_lasts_one_hour():
    control = SimulationControl()
    control.set(30, "Gabriela Peña", NOW)

    assert control.current(NOW + timedelta(minutes=59)).speed == 30
    assert control.current(NOW + timedelta(hours=1)) is None


def test_asking_again_extends_the_hour():
    control = SimulationControl()
    control.set(30, "Gabriela Peña", NOW)
    control.set(60, "Gabriela Peña", NOW + timedelta(minutes=50))

    boost = control.current(NOW + timedelta(minutes=90))
    assert boost.speed == 60
    assert boost.until == NOW + timedelta(minutes=110)


def test_normal_speed_removes_the_boost():
    control = SimulationControl()
    control.set(30, "Gabriela Peña", NOW)

    assert control.set(1, "Gabriela Peña", NOW) is None
    assert control.current(NOW) is None


def test_only_the_offered_speeds():
    with pytest.raises(ValueError):
        SimulationControl().set(1000, "Gabriela Peña", NOW)


def test_an_admin_speeds_it_up_and_the_simulator_is_told(client, login):
    login(role="admin", name="Gabriela Peña")

    response = client.put("/api/live/simulation", json={"speed": 30})

    assert response.status_code == 200
    body = response.json()
    assert body["speed"] == 30
    assert body["set_by"] == "Gabriela Peña"
    assert client.get("/api/live/simulation").json()["speed"] == 30
    assert client.get("/api/telemetry/simulation", headers=KEY).json() == {"speed": 30}


def test_without_a_boost_the_simulator_keeps_its_own_speed(client):
    assert client.get("/api/telemetry/simulation", headers=KEY).json() == {"speed": None}


@pytest.mark.parametrize("role", ["fleet_manager", "mechanic"])
def test_only_admins_see_or_change_the_speed(client, login, role):
    login(role=role)

    assert client.get("/api/live/simulation").status_code == 403
    assert client.put("/api/live/simulation", json={"speed": 30}).status_code == 403


def test_a_speed_not_offered_is_refused(client, login):
    login(role="admin")

    assert client.put("/api/live/simulation", json={"speed": 1000}).status_code == 422


def test_the_simulator_asks_for_the_speed():
    class Api:
        def __init__(self, speed):
            self.speed = speed

        def call(self, method, path, payload=None):
            assert (method, path) == ("GET", "/simulation")
            return {"speed": self.speed}

    assert requested_speed(Api(None), default=1.0) == 1.0
    assert requested_speed(Api(60), default=1.0) == 60.0
    assert requested_speed(Api(None), default=30.0) == 30.0
