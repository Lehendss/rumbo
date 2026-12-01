"""Reparte a los navegadores abiertos lo que llega del GPS, en el mismo proceso.

Cada pestaña en «En vivo» es un suscriptor con su cola. Los endpoints que reciben
posiciones son funciones normales (corren en el pool de hilos de FastAPI), así que
publican con call_soon_threadsafe hacia el bucle de eventos donde viven las colas.

Funciona porque la API corre en un solo proceso. Con varios procesos haría falta algo
en medio (Redis, por ejemplo).
"""

import asyncio
import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from datetime import datetime

# Una pestaña que no lee (dormida, con mala conexión) no acumula sin límite: se le
# saltan mensajes y se pone al día con el próximo.
QUEUE_SIZE = 200


def _default(value):
    if isinstance(value, datetime):
        return value.isoformat()
    raise TypeError(f"No se puede convertir {type(value).__name__} a JSON")


def sse(event: str, data: dict) -> str:
    """Un mensaje en el formato de Server-Sent Events."""
    return f"event: {event}\ndata: {json.dumps(data, default=_default, ensure_ascii=False)}\n\n"


class Broadcaster:
    def __init__(self) -> None:
        self._queues: set[asyncio.Queue[str]] = set()
        self._loop: asyncio.AbstractEventLoop | None = None

    @property
    def subscribers(self) -> int:
        return len(self._queues)

    @asynccontextmanager
    async def subscribe(self) -> AsyncIterator[asyncio.Queue[str]]:
        self._loop = asyncio.get_running_loop()
        queue: asyncio.Queue[str] = asyncio.Queue(QUEUE_SIZE)
        self._queues.add(queue)
        try:
            yield queue
        finally:
            self._queues.discard(queue)

    def publish(self, event: str, data: dict) -> None:
        """Se puede llamar desde cualquier hilo. Sin suscriptores no hace nada."""
        loop = self._loop
        if loop is None or loop.is_closed() or not self._queues:
            return
        message = sse(event, data)
        try:
            loop.call_soon_threadsafe(self._fan_out, message)
        except RuntimeError:
            pass  # el bucle se cerró entre la comprobación y la llamada

    def _fan_out(self, message: str) -> None:
        for queue in list(self._queues):
            if not queue.full():
                queue.put_nowait(message)


broadcaster = Broadcaster()
