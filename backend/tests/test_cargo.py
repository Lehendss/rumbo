import random

from app.services.cargo import CAPACITY_KG, GOODS, pick_cargo
from app.services.trips import CITIES


def test_every_city_ships_something():
    assert set(GOODS) == set(CITIES)


def test_the_load_fits_the_vehicle():
    rng = random.Random(1)
    for vehicle_type, capacity in CAPACITY_KG.items():
        for city in CITIES:
            _, _, weight = pick_cargo(rng, city, vehicle_type)
            assert 0 < weight <= capacity


def test_paute_ships_flowers():
    client, cargo, _ = pick_cargo(random.Random(3), "Paute", "van")
    assert any(cargo == c for c, _ in GOODS["Paute"])
    assert client
