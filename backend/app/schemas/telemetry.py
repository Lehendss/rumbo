from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

from app.schemas.trip import City


class PositionIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trip_id: int
    lat: float = Field(ge=-90, le=90)
    lon: float = Field(ge=-180, le=180)
    km: float = Field(ge=0)
    speed_kmh: float = Field(default=0, ge=0)
    recorded_at: datetime | None = None


class EventIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trip_id: int
    kind: Literal["passed", "incident", "incident_cleared"]
    place: str = Field(default="", max_length=60)
    detail: str = Field(default="", max_length=200)
    delay_minutes: int | None = Field(default=None, ge=0, le=24 * 60)
    incident_id: int | None = None


class DepartureIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle_id: int
    destination: City


class ArrivalIn(BaseModel):
    model_config = ConfigDict(extra="forbid")

    trip_id: int
    end_km: int | None = Field(default=None, ge=0)
