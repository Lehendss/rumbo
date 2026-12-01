from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

City = Literal["Azogues", "Cuenca", "Gualaceo", "Guayaquil", "Loja", "Machala", "Paute"]


class TripCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle_id: int
    driver_id: int
    origin: City
    destination: City
    departed_at: datetime
    start_km: int | None = Field(default=None, ge=0)


class TripClose(BaseModel):
    arrived_at: datetime
    end_km: int = Field(ge=0)


class TripOut(BaseModel):
    id: int
    vehicle_id: int
    plate: str
    driver_id: int
    driver_name: str
    origin: City
    destination: City
    departed_at: datetime
    arrived_at: datetime | None
    start_km: int
    end_km: int | None
    distance_km: int | None

    @classmethod
    def from_model(cls, trip) -> "TripOut":
        return cls(
            id=trip.id,
            vehicle_id=trip.vehicle_id,
            plate=trip.vehicle.plate,
            driver_id=trip.driver_id,
            driver_name=trip.driver.full_name,
            origin=trip.origin,
            destination=trip.destination,
            departed_at=trip.departed_at,
            arrived_at=trip.arrived_at,
            start_km=trip.start_km,
            end_km=trip.end_km,
            distance_km=trip.distance_km,
        )


class TripPage(BaseModel):
    items: list[TripOut]
    total: int
    page: int
    page_size: int
