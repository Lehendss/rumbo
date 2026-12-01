"""«En vivo»: los viajes en curso, la bitácora y lo que va pasando, al momento."""

import asyncio
from typing import Annotated

from fastapi import APIRouter, Depends, Request
from fastapi.responses import StreamingResponse
from sqlalchemy.orm import Session

from app.auth import CurrentUser
from app.db import get_db
from app.schemas.live import LiveSnapshot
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
