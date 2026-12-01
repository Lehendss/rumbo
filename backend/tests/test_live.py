import asyncio
import threading
from datetime import timedelta

from app.clock import utcnow
from app.config import settings
from app.models import Trip
from app.services.broadcast import Broadcaster, sse

KEY = {"X-Device-Key": settings.device_key}


def test_the_live_view_needs_a_session(client):
    assert client.get("/api/live").status_code == 401
    assert client.get("/api/live/stream").status_code == 401


def test_the_snapshot_has_the_map_the_trips_and_the_log(client, login, on_duty):
    login()
    vehicle, _ = on_duty()
    trip = client.post(
        "/api/telemetry/departures",
        json={"vehicle_id": vehicle.id, "destination": "Guayaquil"},
        headers=KEY,
    ).json()
    client.post(
        "/api/telemetry/positions",
        json={"trip_id": trip["id"], "lat": -2.79, "lon": -79.43, "km": 69, "speed_kmh": 41},
        headers=KEY,
    )
    client.post(
        "/api/telemetry/events",
        json={
            "trip_id": trip["id"],
            "kind": "incident",
            "place": "Molleturo",
            "detail": "Neblina densa",
            "delay_minutes": 15,
        },
        headers=KEY,
    )

    live = client.get("/api/live").json()

    assert {r["origin"] for r in live["roads"]} >= {"Cuenca", "Guayaquil"}
    assert "Paute" in {c["name"] for c in live["cities"]}
    [shown] = live["trips"]
    assert shown["plate"] == "ABC-1234"
    assert (shown["km_done"], shown["km_total"], shown["near"]) == (69, 195, "Molleturo")
    assert shown["speed_kmh"] == 41
    assert shown["incidents"][0]["detail"] == "Neblina densa"
    assert shown["eta"] > live["server_time"]
    assert [e["kind"] for e in live["events"]] == ["incident", "departed"]
    assert live["events"][1]["message"] == "ABC-1234 salió de Cuenca hacia Guayaquil"


def test_a_trip_without_positions_is_placed_by_elapsed_time(client, db, login, on_duty):
    login()
    vehicle, _ = on_duty()
    trip = client.post(
        "/api/telemetry/departures",
        json={"vehicle_id": vehicle.id, "destination": "Guayaquil"},
        headers=KEY,
    ).json()
    model = db.get(Trip, trip["id"])
    model.departed_at = utcnow() - timedelta(hours=2)
    db.commit()

    [shown] = client.get("/api/live").json()["trips"]

    # Cuenca–Guayaquil: 195 km en 4 h, a mitad de camino tras 2 h.
    assert 95 <= shown["km_done"] <= 100
    assert shown["lat"] is not None and shown["last_seen_at"] is None


def test_the_broadcaster_delivers_messages_published_from_another_thread():
    broadcaster = Broadcaster()

    async def scenario():
        async with broadcaster.subscribe() as queue:
            assert broadcaster.subscribers == 1
            thread = threading.Thread(target=broadcaster.publish, args=("closed", {"id": 7}))
            thread.start()
            thread.join()
            message = await asyncio.wait_for(queue.get(), timeout=1)
        assert broadcaster.subscribers == 0
        return message

    assert asyncio.run(scenario()) == 'event: closed\ndata: {"id": 7}\n\n'


def test_publishing_without_subscribers_does_nothing():
    Broadcaster().publish("trip", {"id": 1})


def test_sse_messages_are_json_with_dates():
    message = sse("event", {"at": utcnow().replace(microsecond=0), "place": "Girón"})

    assert message.startswith("event: event\ndata: {")
    assert '"place": "Girón"' in message
    assert message.endswith("\n\n")


def test_the_stream_opens_as_server_sent_events(client, login):
    login()

    with client.stream("GET", "/api/live/stream") as response:
        assert response.status_code == 200
        assert response.headers["content-type"].startswith("text/event-stream")
        assert response.headers["cache-control"] == "no-cache"
        assert "retry: 3000" in next(response.iter_text())
