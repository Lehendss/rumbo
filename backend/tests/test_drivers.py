import pytest

DRIVER = {
    "first_name": "Marco",
    "last_name": "Pesántez",
    "cedula": "0103456786",
    "phone": "0991234567",
    "license_type": "E",
    "license_expires_on": "2029-05-31",
    "base": "Cuenca",
}


@pytest.fixture
def manager(login):
    return login(role="fleet_manager")


def test_create_driver(client, manager):
    response = client.post("/api/drivers", json=DRIVER)

    assert response.status_code == 201
    body = response.json()
    assert body["full_name"] == "Marco Pesántez"
    assert body["active"] is True


def test_rejects_invalid_cedula(client, manager):
    response = client.post("/api/drivers", json={**DRIVER, "cedula": "0103456787"})

    assert response.status_code == 422
    assert "Cédula inválida" in response.text


def test_cedula_must_be_unique(client, manager):
    client.post("/api/drivers", json=DRIVER)

    response = client.post("/api/drivers", json={**DRIVER, "first_name": "Otro"})

    assert response.status_code == 409


@pytest.mark.parametrize("license_type", ["A", "B", "D", "e"])
def test_only_professional_licenses_c_and_e(client, manager, license_type):
    response = client.post("/api/drivers", json={**DRIVER, "license_type": license_type})

    assert response.status_code == 422


def test_update_driver(client, manager):
    driver_id = client.post("/api/drivers", json=DRIVER).json()["id"]

    response = client.patch(
        f"/api/drivers/{driver_id}",
        json={"phone": "0987654321", "license_expires_on": "2031-01-15"},
    )

    assert response.json()["phone"] == "0987654321"
    assert response.json()["license_expires_on"] == "2031-01-15"


def test_cannot_take_another_drivers_cedula(client, manager):
    client.post("/api/drivers", json=DRIVER)
    other_id = client.post("/api/drivers", json={**DRIVER, "cedula": "0908765431"}).json()["id"]

    response = client.patch(f"/api/drivers/{other_id}", json={"cedula": "0103456786"})

    assert response.status_code == 409


def test_list_hides_inactive_drivers_unless_asked(client, manager):
    client.post("/api/drivers", json=DRIVER)
    client.post("/api/drivers", json={**DRIVER, "cedula": "0908765431", "active": False})

    active_only = client.get("/api/drivers").json()["items"]
    everyone = client.get("/api/drivers", params={"include_inactive": True}).json()["items"]

    assert [d["cedula"] for d in active_only] == ["0103456786"]
    assert len(everyone) == 2


def test_search_by_name_or_cedula(client, manager):
    client.post("/api/drivers", json=DRIVER)
    client.post(
        "/api/drivers", json={**DRIVER, "cedula": "0908765431", "first_name": "Andrés"}
    )

    by_name = client.get("/api/drivers", params={"q": "andr"}).json()["items"]
    by_cedula = client.get("/api/drivers", params={"q": "01034"}).json()["items"]

    assert [d["first_name"] for d in by_name] == ["Andrés"]
    assert [d["first_name"] for d in by_cedula] == ["Marco"]


def test_list_is_paginated(client, manager):
    client.post("/api/drivers", json=DRIVER)
    client.post("/api/drivers", json={**DRIVER, "cedula": "0908765431", "last_name": "Zúñiga"})

    first = client.get("/api/drivers", params={"page_size": 1}).json()
    second = client.get("/api/drivers", params={"page_size": 1, "page": 2}).json()

    assert first["total"] == 2
    assert [d["cedula"] for d in first["items"]] == ["0103456786"]
    assert [d["cedula"] for d in second["items"]] == ["0908765431"]


def test_mechanic_can_see_but_not_create_drivers(client, login):
    login(role="mechanic")

    assert client.get("/api/drivers").status_code == 200
    assert client.post("/api/drivers", json=DRIVER).status_code == 403
