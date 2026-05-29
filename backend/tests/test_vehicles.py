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


def test_retired_vehicles_only_show_when_filtering_by_that_status(client, logged_in):
    client.post("/api/vehicles", json=VEHICLE)
    client.post("/api/vehicles", json={**VEHICLE, "plate": "GBA-1001", "status": "retired"})

    default = client.get("/api/vehicles").json()
    retired = client.get("/api/vehicles", params={"status": "retired"}).json()

    assert [v["plate"] for v in default["items"]] == ["ABC-1234"]
    assert [v["plate"] for v in retired["items"]] == ["GBA-1001"]


def test_filters_combine(client, logged_in):
    client.post("/api/vehicles", json=VEHICLE)
    client.post("/api/vehicles", json={**VEHICLE, "plate": "GBA-1001", "base": "Guayaquil"})
    client.post(
        "/api/vehicles",
        json={**VEHICLE, "plate": "GBA-1002", "base": "Guayaquil", "type": "heavy_truck"},
    )

    response = client.get("/api/vehicles", params={"base": "Guayaquil", "type": "light_truck"})

    assert [v["plate"] for v in response.json()["items"]] == ["GBA-1001"]


def test_search_by_plate_make_or_model(client, logged_in):
    client.post("/api/vehicles", json=VEHICLE)
    client.post("/api/vehicles", json={**VEHICLE, "plate": "GBA-1001", "make": "Hino"})

    by_make = client.get("/api/vehicles", params={"q": "hino"}).json()
    by_plate = client.get("/api/vehicles", params={"q": "abc"}).json()

    assert [v["plate"] for v in by_make["items"]] == ["GBA-1001"]
    assert [v["plate"] for v in by_plate["items"]] == ["ABC-1234"]


def test_pagination(client, logged_in):
    for n in range(25):
        client.post("/api/vehicles", json={**VEHICLE, "plate": f"ABC-{1000 + n}"})

    first = client.get("/api/vehicles").json()
    second = client.get("/api/vehicles", params={"page": 2}).json()

    assert first["total"] == 25
    assert len(first["items"]) == 20
    assert len(second["items"]) == 5
    assert second["items"][0]["plate"] == "ABC-1020"


def test_vehicles_require_a_session(client):
    assert client.get("/api/vehicles").status_code == 401
