from datetime import datetime

from pydantic import BaseModel


class RoadPoint(BaseModel):
    name: str
    lat: float
    lon: float
    km: float


class RoadOut(BaseModel):
    origin: str
    destination: str
    km: int
    points: list[RoadPoint]


class CityOut(BaseModel):
    name: str
    lat: float
    lon: float


class IncidentOut(BaseModel):
    id: int
    place: str
    detail: str
    delay_minutes: int | None
    occurred_at: datetime


class LiveTrip(BaseModel):
    id: int
    vehicle_id: int
    plate: str
    vehicle_type: str
    driver_name: str
    origin: str
    destination: str
    departed_at: datetime
    client: str
    cargo: str
    weight_kg: int
    km_done: float
    km_total: int
    lat: float | None
    lon: float | None
    speed_kmh: int | None
    last_seen_at: datetime | None
    near: str
    eta: datetime
    incidents: list[IncidentOut]


class LiveEvent(BaseModel):
    id: int
    trip_id: int
    plate: str
    kind: str
    occurred_at: datetime
    place: str
    detail: str
    delay_minutes: int | None
    message: str


class LiveSnapshot(BaseModel):
    server_time: datetime
    roads: list[RoadOut]
    cities: list[CityOut]
    trips: list[LiveTrip]
    events: list[LiveEvent]


class SimulationOut(BaseModel):
    """Aceleración del simulador. Sin aceleración, todo en None."""

    speed: int | None
    until: datetime | None
    set_by: str | None
