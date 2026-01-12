from fastapi import FastAPI

app = FastAPI(title="Rumbo")


@app.get("/api/health")
def health() -> dict[str, str]:
    return {"status": "ok"}
