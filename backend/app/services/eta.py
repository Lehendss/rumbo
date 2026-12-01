"""Cuándo llega un camión.

Lo que falta por recorrer, a la velocidad que el camión trae de verdad en los últimos
minutos, más lo que demoran los incidentes abiertos. Con la velocidad observada (km
por tiempo real transcurrido) la hora de llegada sale bien aunque el simulador corra
acelerado.

Si no hay con qué medir (menos de dos posiciones recientes, o el camión casi no se ha
movido porque está detenido), se usa el promedio de la carretera.
"""

from collections.abc import Sequence
from datetime import datetime, timedelta

# Cuánto hacia atrás se mira para medir la velocidad.
WINDOW = timedelta(minutes=10)
# Menos que esto en la ventana es estar detenido: no sirve para medir.
MIN_PROGRESS_KM = 0.3
# Una velocidad observada muy baja (cuesta arriba, tras un control) no se toma tal cual:
# nunca menos que esta fracción del promedio de la carretera.
MIN_SPEED_FRACTION = 0.4


def observed_speed_kmh(positions: Sequence[tuple[datetime, float]]) -> float | None:
    """km/h entre la posición más antigua y la más reciente dentro de la ventana.

    positions: (cuándo, km recorridos), en cualquier orden.
    """
    if len(positions) < 2:
        return None
    ordered = sorted(positions)
    latest_at, latest_km = ordered[-1]
    window = [(at, km) for at, km in ordered if at >= latest_at - WINDOW]
    if len(window) < 2:
        return None
    first_at, first_km = window[0]
    hours = (latest_at - first_at).total_seconds() / 3600
    progress = latest_km - first_km
    if hours <= 0 or progress < MIN_PROGRESS_KM:
        return None
    return progress / hours


def estimate_arrival(
    now: datetime,
    km_left: float,
    average_kmh: float,
    positions: Sequence[tuple[datetime, float]] = (),
    delays_minutes: Sequence[int] = (),
) -> datetime:
    """La hora estimada de llegada. Nunca antes de now."""
    if km_left <= 0:
        return now
    speed = observed_speed_kmh(positions)
    if speed is None:
        speed = average_kmh
    speed = max(speed, average_kmh * MIN_SPEED_FRACTION)
    driving = timedelta(hours=km_left / speed)
    waiting = timedelta(minutes=sum(d for d in delays_minutes if d and d > 0))
    return now + driving + waiting
