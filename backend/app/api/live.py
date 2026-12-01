"""«En vivo»: los viajes en curso, la bitácora y lo que va pasando, al momento."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session

from app.auth import CurrentUser, require_role
from app.clock import utcnow
from app.db import get_db
from app.models import User
from app.schemas.live import LiveSnapshot, SimulationOut
from app.services import simulation
from app.services.broadcast import broadcaster
from app.services.live import snapshot

router = APIRouter(prefix="/api/live", tags=["live"])

Db = Annotated[Session, Depends(get_db)]

# Un comentario cada tanto mantiene viva la conexión a través de proxies (Caddy).
HEARTBEAT_SECONDS = 15


@router.get("", response_model=LiveSnapshot)
def get_snapshot(db: Db, user: CurrentUser) -> dict:
    return snapshot(db)


@router.get("/stream")
async def stream(request: Request, user: CurrentUser) -> StreamingResponse:
    """Server-Sent Events: `trip` (cómo va un viaje), `event` (una línea de la bitácora)
    y `closed` (un viaje que terminó)."""

    async def messages():
        async with broadcaster.subscribe() as queue:
            # retry: cuánto espera el navegador para reconectarse si se corta.
            yield "retry: 3000\n: conectado\n\n"
            while not await request.is_disconnected():
                try:
                    yield await asyncio.wait_for(queue.get(), timeout=HEARTBEAT_SECONDS)
                except TimeoutError:
                    yield ": latido\n\n"

    return StreamingResponse(
        messages(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# La velocidad del simulador: un control de desarrollo, solo para administradores.
Admin = Annotated[User, Depends(require_role("admin"))]


class SimulationIn(BaseModel):
    speed: int


@router.get("/simulation", response_model=SimulationOut)
def get_simulation(user: Admin) -> dict:
    return simulation.view(simulation.control.current(utcnow()))


@router.put("/simulation", response_model=SimulationOut)
def set_simulation(data: SimulationIn, user: Admin) -> dict:
    """Acelera el simulador una hora (o lo devuelve a su velocidad normal, con 1)."""
    try:
        boost = simulation.control.set(data.speed, user.name, utcnow())
    except ValueError as error:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, str(error)) from error
    view = simulation.view(boost)
    broadcaster.publish("simulation", view)
    return view
