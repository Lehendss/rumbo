"""Las carreteras por las que viajan los camiones, simplificadas.

Cada carretera une dos ciudades y pasa por una lista corta de puntos con nombre (los
pueblos y pasos que un despachador reconoce: Molleturo, Girón, Saraguro). Las
coordenadas son aproximadas: alcanzan para dibujar el mapa, mover los camiones del
simulador y calcular cuánto falta, no para navegar.

Los km de cada punto salen de la distancia en línea recta entre puntos, estirada para
que el total sea el de la carretera: las vías de la sierra dan muchas más vueltas que
la recta.
"""

from dataclasses import dataclass
from functools import cache
from itertools import pairwise
from math import asin, cos, radians, sin, sqrt


@dataclass(frozen=True)
class Point:
    name: str
    lat: float
    lon: float
    km: float  # desde el inicio del recorrido


@dataclass(frozen=True)
class Road:
    origin: str
    destination: str
    km: int
    hours: float  # lo que tarda un camión cargado, sin contratiempos
    points: tuple[Point, ...]

    @property
    def average_kmh(self) -> float:
        return self.km / self.hours


# (origen, destino, km, horas, puntos intermedios: (nombre, lat, lon)).
# El sentido inverso se calcula: no hace falta declararlo.
_ROADS = [
    (
        "Cuenca",
        "Guayaquil",
        195,
        4.0,
        [
            ("Sayausí", -2.871, -79.073),
            ("Tres Cruces", -2.790, -79.232),
            ("Molleturo", -2.796, -79.427),
            ("Puerto Inca", -2.540, -79.545),
            ("Virgen de Fátima", -2.345, -79.640),
            ("Durán", -2.170, -79.830),
        ],
    ),
    (
        "Cuenca",
        "Machala",
        185,
        3.5,
        [
            ("Tarqui", -3.000, -79.040),
            ("Girón", -3.159, -79.149),
            ("Santa Isabel", -3.275, -79.315),
            ("Uzhcurrumi", -3.330, -79.600),
            ("Pasaje", -3.327, -79.806),
        ],
    ),
    (
        "Cuenca",
        "Loja",
        205,
        4.5,
        [
            ("Cumbe", -3.090, -79.010),
            ("Nabón", -3.290, -79.070),
            ("Oña", -3.475, -79.163),
            ("Saraguro", -3.621, -79.237),
            ("San Lucas", -3.730, -79.260),
        ],
    ),
    (
        "Cuenca",
        "Azogues",
        33,
        0.8,
        [
            ("Challuabamba", -2.866, -78.930),
            ("El Descanso", -2.822, -78.879),
        ],
    ),
    (
        "Cuenca",
        "Paute",
        42,
        1.0,
        [
            ("Challuabamba", -2.866, -78.930),
            ("El Descanso", -2.822, -78.879),
            ("Bulán", -2.795, -78.810),
        ],
    ),
    (
        "Cuenca",
        "Gualaceo",
        36,
        0.9,
        [
            ("Challuabamba", -2.866, -78.930),
            ("El Descanso", -2.822, -78.879),
            ("Jadán", -2.858, -78.830),
        ],
    ),
    (
        "Guayaquil",
        "Machala",
        185,
        3.0,
        [
            ("Durán", -2.170, -79.830),
            ("Virgen de Fátima", -2.345, -79.640),
            ("Puerto Inca", -2.540, -79.545),
            ("Naranjal", -2.674, -79.618),
            ("Balao", -2.911, -79.813),
            ("El Guabo", -3.239, -79.831),
        ],
    ),
]

# Desde cada sede, cuánto sale cada destino: lo usan los datos de prueba y el simulador.
ROUTE_WEIGHTS: dict[str, dict[str, int]] = {
    "Cuenca": {"Guayaquil": 4, "Azogues": 3, "Machala": 2, "Loja": 2, "Paute": 2, "Gualaceo": 2},
    "Guayaquil": {"Machala": 4, "Cuenca": 3},
}

CITY_COORDINATES: dict[str, tuple[float, float]] = {
    "Azogues": (-2.740, -78.847),
    "Cuenca": (-2.897, -79.004),
    "Gualaceo": (-2.892, -78.778),
    "Guayaquil": (-2.189, -79.889),
    "Loja": (-3.993, -79.204),
    "Machala": (-3.258, -79.955),
    "Paute": (-2.777, -78.759),
}


def haversine_km(a: tuple[float, float], b: tuple[float, float]) -> float:
    lat1, lon1, lat2, lon2 = map(radians, (*a, *b))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lon2 - lon1) / 2) ** 2
    return 2 * 6371 * asin(sqrt(h))


def _build(origin: str, destination: str, km: int, hours: float, stops) -> Road:
    coords = [(origin, *CITY_COORDINATES[origin])]
    coords += stops
    coords.append((destination, *CITY_COORDINATES[destination]))
    straight = [0.0]
    for (_, *a), (_, *b) in pairwise(coords):
        straight.append(straight[-1] + haversine_km(tuple(a), tuple(b)))
    stretch = km / straight[-1]
    points = tuple(
        Point(name, lat, lon, round(s * stretch, 1))
        for (name, lat, lon), s in zip(coords, straight, strict=True)
    )
    return Road(origin, destination, km, hours, points)


@cache
def _all_roads() -> dict[tuple[str, str], Road]:
    roads = {}
    for origin, destination, km, hours, stops in _ROADS:
        roads[(origin, destination)] = _build(origin, destination, km, hours, stops)
        reversed_stops = list(reversed(stops))
        roads[(destination, origin)] = _build(destination, origin, km, hours, reversed_stops)
    return roads


def road(origin: str, destination: str) -> Road | None:
    return _all_roads().get((origin, destination))


def roads() -> list[Road]:
    """Cada carretera una vez, en el sentido en que se declaró."""
    return [_all_roads()[(o, d)] for o, d, *_ in _ROADS]


def destinations_from(city: str) -> list[Road]:
    return [r for (o, _), r in _all_roads().items() if o == city]


def position_at(r: Road, km: float) -> tuple[float, float]:
    """Latitud y longitud a km del inicio del recorrido (se queda en los extremos)."""
    km = min(max(km, 0.0), r.km)
    for a, b in pairwise(r.points):
        if km <= b.km:
            t = 0.0 if b.km == a.km else (km - a.km) / (b.km - a.km)
            return (round(a.lat + (b.lat - a.lat) * t, 5), round(a.lon + (b.lon - a.lon) * t, 5))
    last = r.points[-1]
    return (last.lat, last.lon)


def place_near(r: Road, km: float) -> str:
    """El punto con nombre más cercano: «cerca de Molleturo»."""
    return min(r.points, key=lambda p: abs(p.km - km)).name
