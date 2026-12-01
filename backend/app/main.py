from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, RedirectResponse
from fastapi.staticfiles import StaticFiles

from app import maintenance
from app.api import (
    assignments,
    auth,
    dashboard,
    drivers,
    live,
    telemetry,
    trips,
    users,
    vehicles,
    work_orders,
)
from app.config import settings

app = FastAPI(title="Rumbo")

app.include_router(auth.router)
app.include_router(users.router)
app.include_router(vehicles.router)
app.include_router(drivers.router)
app.include_router(assignments.router)
app.include_router(dashboard.router)
app.include_router(work_orders.router)
app.include_router(trips.router)
app.include_router(telemetry.router)
app.include_router(live.router)
app.include_router(maintenance.router)


@app.middleware("http")
async def redirect_bare_localhost(request: Request, call_next):
    """localhost a secas comparte cookies con otras apps locales: redirige a <carpeta>.localhost.

    El GPS (y el simulador) no usa cookies y llama a 127.0.0.1 tal cual: no se redirige.
    """
    host = request.url.hostname
    device = request.url.path.startswith("/api/telemetry/")
    if host in ("localhost", "127.0.0.1") and request.headers.get("host") and not device:
        port = f":{request.url.port}" if request.url.port else ""
        target = request.url.replace(netloc=f"{settings.dev_host}{port}")
        return RedirectResponse(str(target), status_code=307)
    return await call_next(request)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


# En producción el mismo proceso sirve el frontend compilado.
if settings.frontend_dist.is_dir():
    app.mount(
        "/assets", StaticFiles(directory=settings.frontend_dist / "assets"), name="assets"
    )

    # HEAD también: algunos generadores de vistas previas de enlaces preguntan así primero.
    @app.api_route("/{path:path}", methods=["GET", "HEAD"], include_in_schema=False)
    def spa(path: str) -> FileResponse:
        if path.startswith("api/"):
            raise HTTPException(404, "No encontrado")
        file = (settings.frontend_dist / path).resolve()
        if path and file.is_file() and file.is_relative_to(settings.frontend_dist.resolve()):
            return FileResponse(file)
        return FileResponse(settings.frontend_dist / "index.html")
