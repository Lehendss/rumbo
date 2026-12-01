import pytest

from app.services import roads
from app.services.trips import CITIES


def test_every_road_joins_two_known_cities():
    for r in roads.roads():
        assert r.origin in CITIES
        assert r.destination in CITIES


def test_points_run_from_zero_to_the_road_length():
    for r in roads.roads():
        kms = [p.km for p in r.points]
        assert kms[0] == 0
        assert kms[-1] == pytest.approx(r.km, abs=0.1)
        assert kms == sorted(kms)


def test_the_way_back_is_the_same_road_reversed():
    there = roads.road("Cuenca", "Guayaquil")
    back = roads.road("Guayaquil", "Cuenca")

    assert back.km == there.km
    assert [p.name for p in back.points] == [p.name for p in reversed(there.points)]


def test_position_at_the_ends_is_the_city():
    r = roads.road("Cuenca", "Loja")

    assert roads.position_at(r, 0) == roads.CITY_COORDINATES["Cuenca"]
    assert roads.position_at(r, r.km) == roads.CITY_COORDINATES["Loja"]
    assert roads.position_at(r, r.km + 50) == roads.CITY_COORDINATES["Loja"]


def test_place_near_names_the_closest_point():
    r = roads.road("Cuenca", "Guayaquil")
    molleturo = next(p for p in r.points if p.name == "Molleturo")

    assert roads.place_near(r, molleturo.km + 2) == "Molleturo"


def test_there_is_no_road_to_quito():
    assert roads.road("Cuenca", "Quito") is None
    assert "Quito" not in CITIES
