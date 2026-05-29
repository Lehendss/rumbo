import re
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.clock import local_today

VehicleType = Literal["heavy_truck", "light_truck", "van", "pickup"]
VehicleStatus = Literal["active", "in_shop", "out_of_service", "retired"]
Base = Literal["Cuenca", "Guayaquil"]

PLATE_RE = re.compile(r"^[A-Z]{3}-\d{4}$")


def _check_year(year: int) -> int:
    if not 1990 <= year <= local_today().year + 1:
        raise ValueError("Año fuera de rango")
    return year


class VehicleCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    plate: str
    make: str = Field(min_length=1, max_length=60)
    model: str = Field(min_length=1, max_length=60)
    year: int
    type: VehicleType
    base: Base
    odometer_km: int = Field(ge=0)
    status: VehicleStatus = "active"

    @field_validator("plate")
    @classmethod
    def normalize_plate(cls, plate: str) -> str:
        plate = plate.strip().upper()
        if not PLATE_RE.match(plate):
            raise ValueError("La placa debe tener el formato ABC-1234")
        return plate

    @field_validator("year")
    @classmethod
    def check_year(cls, year: int) -> int:
        return _check_year(year)


class VehicleUpdate(BaseModel):
    """La placa no se puede cambiar: no está entre los campos."""

    model_config = ConfigDict(extra="forbid")

    make: str | None = Field(default=None, min_length=1, max_length=60)
    model: str | None = Field(default=None, min_length=1, max_length=60)
    year: int | None = None
    type: VehicleType | None = None
    base: Base | None = None
    odometer_km: int | None = Field(default=None, ge=0)
    status: VehicleStatus | None = None

    @field_validator("year")
    @classmethod
    def check_year(cls, year: int | None) -> int | None:
        return None if year is None else _check_year(year)


class VehicleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    plate: str
    make: str
    model: str
    year: int
    type: VehicleType
    base: Base
    odometer_km: int
    status: VehicleStatus
    created_at: datetime


class VehiclePage(BaseModel):
    items: list[VehicleOut]
    total: int
    page: int
    page_size: int
