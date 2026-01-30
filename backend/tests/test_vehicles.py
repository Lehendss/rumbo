import pytest

VEHICLE = {
    "plate": "abc-1234",
    "make": "Chevrolet",
    "model": "NPR",
    "year": 2019,
    "type": "light_truck",
    "base": "Cuenca",
    "odometer_km": 182000,
}


@pytest.fixture
def logged_in(login):
    return login()


def test_create_vehicle_normalizes_the_plate(client, logged_in):
    response = client.post("/api/vehicles", json=VEHICLE)

    assert response.status_code == 201
    assert response.json()["plate"] == "ABC-1234"
    assert response.json()["status"] == "active"


@pytest.mark.parametrize("plate", ["AB-1234", "ABC1234", "ABC-12345", "123-ABCD"])
def test_rejects_badly_formatted_plates(client, logged_in, plate):
    response = client.post("/api/vehicles", json={**VEHICLE, "plate": plate})

    assert response.status_code == 422


def test_plate_must_be_unique(client, logged_in):
    client.post("/api/vehicles", json=VEHICLE)

    response = client.post("/api/vehicles", json={**VEHICLE, "plate": "ABC-1234"})

    assert response.status_code == 409


def test_plate_cannot_be_changed(client, logged_in):
    vehicle_id = client.post("/api/vehicles", json=VEHICLE).json()["id"]

    response = client.patch(f"/api/vehicles/{vehicle_id}", json={"plate": "XYZ-9999"})

    assert response.status_code == 422


def test_update_vehicle(client, logged_in):
    vehicle_id = client.post("/api/vehicles", json=VEHICLE).json()["id"]

    response = client.patch(f"/api/vehicles/{vehicle_id}", json={"status": "in_shop"})

    assert response.status_code == 200
    assert response.json()["status"] == "in_shop"


def test_retired_vehicles_are_hidden_by_default(client, logged_in):
    client.post("/api/vehicles", json=VEHICLE)
    client.post("/api/vehicles", json={**VEHICLE, "plate": "GBA-1001", "status": "retired"})

    default = client.get("/api/vehicles").json()
    everything = client.get("/api/vehicles", params={"include_retired": True}).json()

    assert [v["plate"] for v in default] == ["ABC-1234"]
    assert len(everything) == 2


def test_vehicles_require_a_session(client):
    assert client.get("/api/vehicles").status_code == 401
