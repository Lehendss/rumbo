from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="RUMBO_", env_file=".env", extra="ignore")

    database_path: Path = BACKEND_DIR / "rumbo.db"
    session_hours: int = 8
    # En producción (HTTPS) la cookie de sesión solo viaja cifrada.
    cookie_secure: bool = False
    # En desarrollo cada copia del repo se sirve en <carpeta>.localhost, así dos
    # copias no comparten cookies de sesión.
    dev_host: str = f"{REPO_DIR.name}.localhost"
    # Build del frontend (npm run build). Si existe, FastAPI lo sirve en "/".
    frontend_dist: Path = REPO_DIR / "frontend" / "dist"
    # Clave con la que el GPS de los camiones (o el simulador) manda posiciones. En
    # producción se cambia con RUMBO_DEVICE_KEY.
    device_key: str = "rumbo-dev-gps"

    @property
    def database_url(self) -> str:
        return f"sqlite:///{self.database_path}"


settings = Settings()
