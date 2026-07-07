from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class OdometerReadingIn(BaseModel):
    reading_km: int = Field(ge=0)
    recorded_at: datetime | None = None


class OdometerReadingOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    reading_km: int
    recorded_at: datetime
    source: Literal["initial", "manual", "maintenance", "trip"]
