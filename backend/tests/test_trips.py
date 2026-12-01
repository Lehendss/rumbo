from app.clock import utcnow


def test_a_trip_carries_its_cargo(client, login, on_duty):
    login(role="fleet_manager")
    vehicle, driver = on_duty()

    response = client.post(
        "/api/trips",
        json={
            "vehicle_id": vehicle.id,
            "driver_id": driver.id,
            "origin": "Paute",
            "destination": "Cuenca",
            "departed_at": utcnow().isoformat(),
            "client": "Flores de Paute",
            "cargo": "Rosas de exportación",
            "weight_kg": 1800,
        },
    )

    assert response.status_code == 201
    trip = response.json()
    assert (trip["client"], trip["cargo"], trip["weight_kg"]) == (
        "Flores de Paute",
        "Rosas de exportación",
        1800,
    )


def test_cargo_is_optional(client, login, on_duty):
    login(role="fleet_manager")
    vehicle, driver = on_duty()

    response = client.post(
        "/api/trips",
        json={
            "vehicle_id": vehicle.id,
            "driver_id": driver.id,
            "origin": "Cuenca",
            "destination": "Gualaceo",
            "departed_at": utcnow().isoformat(),
        },
    )

    assert response.status_code == 201
    assert response.json()["weight_kg"] == 0


def test_quito_is_no_longer_a_destination(client, login, on_duty):
    login(role="fleet_manager")
    vehicle, driver = on_duty()

    response = client.post(
        "/api/trips",
        json={
            "vehicle_id": vehicle.id,
            "driver_id": driver.id,
            "origin": "Cuenca",
            "destination": "Quito",
            "departed_at": utcnow().isoformat(),
        },
    )

    assert response.status_code == 422
    assert "Paute" in client.get("/api/trips/cities").json()


def test_old_trips_to_cities_no_longer_offered_still_list(client, db, login, on_duty):
    from app.models import Trip

    login()
    vehicle, driver = on_duty()
    db.add(
        Trip(
            vehicle_id=vehicle.id,
            driver_id=driver.id,
            origin="Cuenca",
            destination="Quito",
            departed_at=utcnow(),
            start_km=1000,
        )
    )
    db.commit()

    response = client.get("/api/trips")

    assert response.status_code == 200
    assert response.json()["items"][0]["destination"] == "Quito"
