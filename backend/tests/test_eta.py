import random
from datetime import UTC, datetime, timedelta

from app.services.eta import estimate_arrival, observed_speed_kmh

NOW = datetime(2026, 12, 4, 15, 0, tzinfo=UTC)


def track(speed_kmh: float, minutes: int = 10, start_km: float = 50) -> list:
    """Una posición por minuto a velocidad constante, la última en NOW."""
    return [
        (NOW - timedelta(minutes=minutes - i), start_km + speed_kmh * i / 60)
        for i in range(minutes + 1)
    ]


def test_without_positions_the_road_average_is_used():
    eta = estimate_arrival(NOW, km_left=100, average_kmh=50)

    assert eta == NOW + timedelta(hours=2)


def test_the_observed_speed_wins_over_the_average():
    eta = estimate_arrival(NOW, km_left=60, average_kmh=40, positions=track(60))

    assert eta == NOW + timedelta(hours=1)


def test_a_sped_up_feed_gives_an_arrival_in_real_time():
    # El simulador a 30×: 1.800 km/h observados en tiempo real.
    eta = estimate_arrival(NOW, km_left=90, average_kmh=50, positions=track(1800))

    assert eta == NOW + timedelta(minutes=3)


def test_a_stopped_truck_falls_back_to_the_average():
    stopped = [(NOW - timedelta(minutes=m), 80.0) for m in range(6)]

    assert observed_speed_kmh(stopped) is None
    assert estimate_arrival(NOW, 50, 50, stopped) == NOW + timedelta(hours=1)


def test_open_incidents_add_their_delay():
    eta = estimate_arrival(NOW, km_left=50, average_kmh=50, delays_minutes=[25, 10])

    assert eta == NOW + timedelta(hours=1, minutes=35)


def test_positions_older_than_the_window_are_ignored():
    old = [(NOW - timedelta(minutes=40), 0.0)]
    recent = track(60, minutes=5, start_km=100)

    assert round(observed_speed_kmh(old + recent)) == 60


def test_arrived_means_now():
    assert estimate_arrival(NOW, km_left=0, average_kmh=50) == NOW
    assert estimate_arrival(NOW, km_left=-3, average_kmh=50) == NOW


def test_properties_never_in_the_past_and_more_km_never_earlier():
    rng = random.Random(7)
    for _ in range(500):
        average = rng.uniform(20, 90)
        positions = track(rng.uniform(0, 120), minutes=rng.randint(0, 15))
        delays = [rng.randint(0, 60) for _ in range(rng.randint(0, 3))]
        km = rng.uniform(-10, 300)
        more = km + rng.uniform(0, 100)

        eta = estimate_arrival(NOW, km, average, positions, delays)
        later = estimate_arrival(NOW, more, average, positions, delays)

        assert eta >= NOW
        assert later >= eta
