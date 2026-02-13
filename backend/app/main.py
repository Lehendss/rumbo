from fastapi import FastAPI

from app import maintenance
from app.api import auth, vehicles

app = FastAPI(title="Rumbo")

app.include_router(auth.router)
app.include_router(vehicles.router)
app.include_router(maintenance.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
