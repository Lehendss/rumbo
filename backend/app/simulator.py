"""Simulador del GPS de la flota.

Hace de los equipos GPS de los camiones: mueve los viajes abiertos por sus carreteras,
manda una posición cada pocos segundos, avisa al pasar por cada pueblo, reporta
incidentes (derrumbes y neblina en la sierra, controles, llantas ponchadas), cierra el
viaje al llegar y despacha camiones nuevos siguiendo las reglas de los viajes.

Habla con la API por HTTP, como lo haría un equipo de verdad, con la clave del equipo:

    uv run python -m app.simulator --speed 1 --url http://127.0.0.1:8000
    make simulate SPEED=30

--speed acelera el tiempo simulado: a 30× un viaje de 4 horas dura 8 minutos. Con la
misma --seed, el simulador toma las mismas decisiones. Un administrador puede además
acelerarlo una hora desde «En vivo»: cada pocos segundos el simulador pregunta a la API
a qué velocidad ir (GET /api/telemetry/simulation).

Solo usa la biblioteca estándar para HTTP: en el servidor no hace falta instalar nada.
"""

import argparse
import json
import os
import random
import signal
import sys
import time
import urllib.error
import urllib.request
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import UTC, datetime, timedelta
from zoneinfo import ZoneInfo

from app.services import roads

LOCAL_TZ = ZoneInfo("America/Guayaquil")

# Puntos de la sierra donde se cierra la neblina y caen derrumbes.
HOTSPOTS = ("Tres Cruces", "Molleturo", "Saraguro", "Oña", "Uzhcurrumi")
HOTSPOT_RADIUS_KM = 15
# Incidentes por km recorrido.
INCIDENT_RATE = 0.0012
HOTSPOT_FACTOR = 5

# (detalle, demora mínima y máxima en minutos, cuánto avanza mientras dura: 0 detenido)
MOUNTAIN_INCIDENTS = [
    ("Derrumbe en la vía, paso a un carril", 20, 55, 0.0),
    ("Neblina densa", 10, 25, 0.4),
]
ROAD_INCIDENTS = [
    ("Control policial", 8, 20, 0.0),
    ("Llanta ponchada", 25, 50, 0.0),
    ("Parada no programada", 15, 35, 0.0),
]

# Al despachar: horario (hora de Ecuador) y cuántos camiones en ruta busca mantener.
FIRST_DEPARTURE_HOUR = 5
LAST_DEPARTURE_HOUR = 19
TARGET_ON_ROAD = (6, 9)
# En promedio, cada cuánto sale un camión si faltan camiones en ruta (tiempo simulado).
DEPARTURE_EVERY = timedelta(minutes=10)
REST_AFTER_ARRIVAL = (timedelta(hours=1), timedelta(hours=3))
# Cada cuánto (tiempo real) vuelve a pedir el estado: viajes abiertos o cerrados a mano.
REFRESH_EVERY_SECONDS = 300
# Cada cuánto (tiempo real) pregunta si un administrador lo aceleró desde «En vivo».
SPEED_EVERY_SECONDS = 5
# Lo que puede avanzar un viaje sin posiciones al retomarlo: no llega solo.
MAX_ESTIMATED_PROGRESS = 0.9


class ApiDown(Exception):
    pass


class ApiError(Exception):
    def __init__(self, status: int, detail: str) -> None:
        super().__init__(f"{status}: {detail}")
        self.status = status
        self.detail = detail


class Api:
    def __init__(self, url: str, key: str) -> None:
        self.url = url.rstrip("/")
        self.key = key

    def call(self, method: str, path: str, payload: dict | None = None):
        body = json.dumps(payload).encode() if payload is not None else None
        request = urllib.request.Request(
            f"{self.url}/api/telemetry{path}",
            data=body,
            method=method,
            headers={"X-Device-Key": self.key, "Content-Type": "application/json"},
        )
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                data = response.read()
                return json.loads(data) if data else None
        except urllib.error.HTTPError as error:
            try:
                detail = json.loads(error.read()).get("detail", "")
            except (ValueError, AttributeError):
                detail = error.reason
            if error.code >= 500:
                raise ApiDown(f"{error.code} {detail}") from error
            raise ApiError(error.code, str(detail)) from error
        except (urllib.error.URLError, TimeoutError, ConnectionError) as error:
            raise ApiDown(str(error)) from error


def parse_time(value: str | None) -> datetime | None:
    if not value:
        return None
    at = datetime.fromisoformat(value)
    return at if at.tzinfo else at.replace(tzinfo=UTC)


@dataclass
class Incident:
    id: int
    detail: str
    left: float  # segundos simulados hasta que se despeje
    pace: float  # 0: detenido; 0.4: avanza despacio


@dataclass
class Run:
    """Un viaje en curso, tal como lo lleva el simulador."""

    trip_id: int
    plate: str
    vehicle_id: int
    vehicle_type: str
    base: str
    road: roads.Road
    km: float
    speeds: list[float]  # km/h de cada tramo entre puntos
    incident: Incident | None = None
    speed_kmh: float = 0.0

    def segment(self) -> int:
        for i, point in enumerate(self.road.points[1:]):
            if self.km < point.km:
                return i
        return len(self.road.points) - 2


@dataclass
class Idle:
    vehicle_id: int
    plate: str
    vehicle_type: str
    base: str
    city: str
    has_driver: bool
    rest: float  # segundos simulados de descanso que le quedan


@dataclass
class Simulator:
    api: Api
    speed: float
    rng: random.Random
    # Siempre la hora real: la velocidad solo hace correr más rápido los viajes, los
    # incidentes y los descansos, que se llevan como cuentas regresivas.
    clock: Callable[[], datetime] = field(default=lambda: datetime.now(UTC))
    runs: dict[int, Run] = field(default_factory=dict)
    idle: dict[int, Idle] = field(default_factory=dict)
    next_target: int = 7

    # --- Tiempo -------------------------------------------------------------------

    def now(self) -> datetime:
        return self.clock()

    def say(self, message: str) -> None:
        clock = self.now().astimezone(LOCAL_TZ).strftime("%H:%M")
        print(f"{clock}  {message}", flush=True)

    # --- Estado ---------------------------------------------------------------------

    def segment_speeds(self, road: roads.Road) -> list[float]:
        """Velocidad de cada tramo: más rápido en la costa, más lento en la sierra, con
        el total ajustado a lo que tarda la carretera."""
        weights = []
        for a, b in zip(road.points, road.points[1:], strict=False):
            coast = a.lon < -79.45 and b.lon < -79.45
            weights.append(1.4 if coast else 0.85)
        lengths = [b.km - a.km for a, b in zip(road.points, road.points[1:], strict=False)]
        scale = sum(n / w for n, w in zip(lengths, weights, strict=True)) / road.hours
        return [scale * w for w in weights]

    def load(self, state: dict) -> None:
        now = self.now()
        open_ids = set()
        for trip in state["trips"]:
            open_ids.add(trip["id"])
            if trip["id"] in self.runs:
                continue
            road = roads.road(trip["origin"], trip["destination"])
            if road is None:
                continue
            km = trip["km"]
            if km is None:
                hours = (now - parse_time(trip["departed_at"])).total_seconds() / 3600
                km = min(max(hours, 0) * road.average_kmh, road.km * MAX_ESTIMATED_PROGRESS)
            run = Run(
                trip_id=trip["id"],
                plate=trip["plate"],
                vehicle_id=trip["vehicle_id"],
                vehicle_type=trip["vehicle_type"],
                base=trip["base"],
                road=road,
                km=km,
                speeds=self.segment_speeds(road),
            )
            for incident in trip["incidents"]:
                minutes = incident["delay_minutes"] or self.rng.randint(5, 15)
                run.incident = Incident(incident["id"], incident["detail"], minutes * 60.0, 0.0)
            self.runs[trip["id"]] = run
            self.say(f"{run.plate} en ruta {road.origin} → {road.destination}, km {km:.0f}")
        for trip_id in list(self.runs):
            if trip_id not in open_ids:
                del self.runs[trip_id]

        known = self.idle
        self.idle = {}
        for vehicle in state["vehicles"]:
            arrived = parse_time(vehicle["last_arrived_at"])
            if vehicle["id"] in known:
                rest = known[vehicle["id"]].rest
            elif arrived:
                rest = max(0.0, (arrived + timedelta(hours=1) - now).total_seconds())
            else:
                rest = 0.0
            self.idle[vehicle["id"]] = Idle(
                vehicle_id=vehicle["id"],
                plate=vehicle["plate"],
                vehicle_type=vehicle["type"],
                base=vehicle["base"],
                city=vehicle["city"],
                has_driver=vehicle["has_driver"],
                rest=rest,
            )

    def refresh(self) -> None:
        self.load(self.api.call("GET", "/state"))

    # --- Un viaje -----------------------------------------------------------------

    def roll_incident(self, run: Run, km_from: float, km_to: float) -> None:
        travelled = km_to - km_from
        hot = any(
            abs(p.km - km_to) <= HOTSPOT_RADIUS_KM and p.name in HOTSPOTS for p in run.road.points
        )
        rate = INCIDENT_RATE * (HOTSPOT_FACTOR if hot else 1)
        if self.rng.random() >= rate * travelled:
            return
        choices = MOUNTAIN_INCIDENTS + ROAD_INCIDENTS if hot else ROAD_INCIDENTS
        detail, low, high, pace = self.rng.choice(choices)
        delay = self.rng.randint(low, high)
        place = roads.place_near(run.road, km_to)
        event = self.api.call(
            "POST",
            "/events",
            {
                "trip_id": run.trip_id,
                "kind": "incident",
                "place": place,
                "detail": detail,
                "delay_minutes": delay,
            },
        )
        run.incident = Incident(event["id"], detail, delay * 60.0, pace)
        self.say(f"{run.plate} reporta {detail.lower()} cerca de {place} (+{delay} min)")

    def clear_incident(self, run: Run) -> None:
        incident = run.incident
        run.incident = None
        try:
            self.api.call(
                "POST",
                "/events",
                {"trip_id": run.trip_id, "kind": "incident_cleared", "incident_id": incident.id},
            )
        except ApiError:
            pass  # ya despejado (por ejemplo, desde otra instancia)
        self.say(f"{run.plate}: se despejó {incident.detail.lower()}")

    def advance(self, run: Run, seconds: float) -> None:
        if run.incident:
            run.incident.left -= seconds
            if run.incident.left <= 0:
                self.clear_incident(run)
        base = run.speeds[run.segment()]
        target = base * self.rng.uniform(0.85, 1.12)
        if run.incident:
            target = base * run.incident.pace
        # La velocidad cambia de a poco, no a saltos.
        run.speed_kmh += (target - run.speed_kmh) * 0.5
        km_from = run.km
        run.km = min(run.km + run.speed_kmh * seconds / 3600, run.road.km)

        for point in run.road.points[1:-1]:
            if km_from < point.km <= run.km:
                self.api.call(
                    "POST",
                    "/events",
                    {"trip_id": run.trip_id, "kind": "passed", "place": point.name},
                )
        if run.incident is None and run.km < run.road.km:
            self.roll_incident(run, km_from, run.km)

        if run.km >= run.road.km:
            self.arrive(run)
            return
        lat, lon = roads.position_at(run.road, run.km)
        self.api.call(
            "POST",
            "/positions",
            {
                "trip_id": run.trip_id,
                "lat": lat,
                "lon": lon,
                "km": round(run.km, 2),
                "speed_kmh": round(run.speed_kmh, 1),
            },
        )

    def arrive(self, run: Run) -> None:
        try:
            self.api.call("POST", "/arrivals", {"trip_id": run.trip_id})
        except ApiError as error:
            self.say(f"{run.plate}: no se pudo cerrar el viaje ({error.detail})")
        del self.runs[run.trip_id]
        low, high = REST_AFTER_ARRIVAL
        rest = (low + (high - low) * self.rng.random()).total_seconds()
        self.idle[run.vehicle_id] = Idle(
            vehicle_id=run.vehicle_id,
            plate=run.plate,
            vehicle_type=run.vehicle_type,
            base=run.base,
            city=run.road.destination,
            has_driver=True,
            rest=rest,
        )
        self.say(f"{run.plate} llegó a {run.road.destination}")

    # --- Despachos ----------------------------------------------------------------

    def in_service_hours(self) -> bool:
        if self.speed > 1:
            return True  # acelerado: que la demo no se quede sin camiones de noche
        hour = self.now().astimezone(LOCAL_TZ).hour
        return FIRST_DEPARTURE_HOUR <= hour < LAST_DEPARTURE_HOUR

    def pick_destination(self, vehicle: Idle) -> str | None:
        options = roads.destinations_from(vehicle.city)
        if not options:
            return None
        names = [r.destination for r in options]
        if vehicle.city != vehicle.base:
            if vehicle.base in names and self.rng.random() < 0.85:
                return vehicle.base
            return self.rng.choice(names)
        weights = roads.ROUTE_WEIGHTS.get(vehicle.city, {})
        return self.rng.choices(names, weights=[weights.get(n, 1) for n in names])[0]

    def maybe_depart(self, seconds: float) -> None:
        if not self.in_service_hours() or len(self.runs) >= TARGET_ON_ROAD[1]:
            return
        if len(self.runs) >= self.next_target:
            return
        chance = seconds / DEPARTURE_EVERY.total_seconds()
        if self.rng.random() >= chance:
            return
        ready = [v for v in self.idle.values() if v.has_driver and v.rest <= 0]
        if not ready:
            return
        vehicle = self.rng.choice(ready)
        destination = self.pick_destination(vehicle)
        if destination is None:
            vehicle.rest = 3600.0
            return
        try:
            trip = self.api.call(
                "POST",
                "/departures",
                {"vehicle_id": vehicle.vehicle_id, "destination": destination},
            )
        except ApiError as error:
            self.say(f"{vehicle.plate} no sale: {error.detail}")
            vehicle.rest = 3600.0
            return
        road = roads.road(trip["origin"], trip["destination"])
        del self.idle[vehicle.vehicle_id]
        self.runs[trip["id"]] = Run(
            trip_id=trip["id"],
            plate=trip["plate"],
            vehicle_id=trip["vehicle_id"],
            vehicle_type=trip["vehicle_type"],
            base=vehicle.base,
            road=road,
            km=0.0,
            speeds=self.segment_speeds(road),
        )
        self.next_target = self.rng.randint(*TARGET_ON_ROAD)
        self.say(
            f"{trip['plate']} salió de {trip['origin']} hacia {trip['destination']}"
            f" con {trip['cargo'].lower()} ({trip['weight_kg']:,} kg)".replace(",", ".")
        )

    # --- Bucle ----------------------------------------------------------------------

    def tick(self, seconds: float) -> None:
        """Avanza `seconds` de tiempo simulado (los reales por la velocidad)."""
        for vehicle in self.idle.values():
            vehicle.rest -= seconds
        for run in list(self.runs.values()):
            try:
                self.advance(run, seconds)
            except ApiError as error:
                # El viaje se cerró o cambió desde la app: se retoma con el próximo estado.
                self.say(f"{run.plate}: {error.detail}")
                self.runs.pop(run.trip_id, None)
        self.maybe_depart(seconds)


def requested_speed(api: Api, default: float) -> float:
    """La velocidad pedida desde «En vivo», o la propia si nadie lo aceleró.

    Si la API todavía no conoce el control (una versión anterior), sigue con la propia.
    """
    try:
        speed = api.call("GET", "/simulation")["speed"]
    except ApiError:
        return default
    return default if speed is None else float(speed)


def run(args: argparse.Namespace) -> None:
    api = Api(args.url, args.key)
    sim = Simulator(api=api, speed=args.speed, rng=random.Random(args.seed))
    print(
        f"Simulador del GPS de Rumbo → {args.url} a {args.speed:g}×. Ctrl-C para detener.",
        flush=True,
    )
    backoff = 1.0
    loaded = False
    last_refresh = time.monotonic()
    last_tick = time.monotonic()
    last_speed_check = 0.0
    while True:
        try:
            if not loaded or time.monotonic() - last_refresh > REFRESH_EVERY_SECONDS:
                sim.refresh()
                if not loaded:
                    sim.say(f"{len(sim.runs)} viajes en ruta, {len(sim.idle)} vehículos libres")
                loaded = True
                last_refresh = time.monotonic()
                last_tick = time.monotonic()
            if time.monotonic() - last_speed_check > SPEED_EVERY_SECONDS:
                speed = requested_speed(api, args.speed)
                if speed != sim.speed:
                    sim.say(f"Velocidad: {speed:g}×")
                    sim.speed = speed
                last_speed_check = time.monotonic()
            time.sleep(args.tick)
            now = time.monotonic()
            sim.tick((now - last_tick) * sim.speed)
            last_tick = now
            backoff = 1.0
        except ApiDown as error:
            print(f"La API no responde ({error}); reintento en {backoff:.0f} s", flush=True)
            time.sleep(backoff)
            backoff = min(backoff * 2, 30)
            loaded = False  # al volver, retoma desde el estado de la API


def _stop(*_) -> None:
    raise KeyboardInterrupt


def main(argv: list[str] | None = None) -> None:
    parser = argparse.ArgumentParser(description="Simulador del GPS de la flota de Rumbo")
    parser.add_argument("--url", default="http://127.0.0.1:8000")
    parser.add_argument("--key", default=os.environ.get("RUMBO_DEVICE_KEY", "rumbo-dev-gps"))
    parser.add_argument("--speed", type=float, default=1.0, help="1 = tiempo real")
    parser.add_argument("--tick", type=float, default=2.0, help="segundos entre posiciones")
    parser.add_argument("--seed", type=int, default=2026)
    args = parser.parse_args(argv)
    if args.speed <= 0:
        parser.error("--speed tiene que ser mayor que cero")

    # systemd detiene con SIGTERM: que salga igual que con Ctrl-C.
    signal.signal(signal.SIGTERM, _stop)
    try:
        run(args)
    except KeyboardInterrupt:
        print("\nSimulador detenido.", flush=True)
        sys.exit(0)


if __name__ == "__main__":
    main()
