from fastapi import FastAPI

from app.api import auth

app = FastAPI(title="Rumbo")

app.include_router(auth.router)


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
