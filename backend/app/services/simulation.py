"""La velocidad del simulador del GPS, que un administrador puede subir desde «En vivo».

Vive en la memoria del proceso de la API, no en la base: si la app se reinicia, el
simulador vuelve a su propia velocidad (la de `--speed`; 1× en producción). Una
aceleración dura una hora y se apaga sola; pedirla de nuevo la extiende otra hora.
"""

import threading
from dataclasses import dataclass
from datetime import datetime, timedelta

BOOST_DURATION = timedelta(hours=1)
# 1 es «normal»: quita la aceleración y el simulador sigue a su propia velocidad.
SPEEDS = (1, 10, 30, 60)


@dataclass(frozen=True)
class Boost:
    speed: int
    until: datetime
    set_by: str


class SimulationControl:
    def __init__(self) -> None:
        self._boost: Boost | None = None
        self._lock = threading.Lock()

    def current(self, now: datetime) -> Boost | None:
        with self._lock:
            if self._boost is not None and self._boost.until <= now:
                self._boost = None
            return self._boost

    def set(self, speed: int, set_by: str, now: datetime) -> Boost | None:
        if speed not in SPEEDS:
            raise ValueError(f"Velocidad no permitida: {speed}")
        with self._lock:
            self._boost = None if speed == 1 else Boost(speed, now + BOOST_DURATION, set_by)
            return self._boost


def view(boost: Boost | None) -> dict:
    """Lo que ven la pantalla y el stream: sin aceleración, `speed` es None."""
    if boost is None:
        return {"speed": None, "until": None, "set_by": None}
    return {"speed": boost.speed, "until": boost.until, "set_by": boost.set_by}


control = SimulationControl()
