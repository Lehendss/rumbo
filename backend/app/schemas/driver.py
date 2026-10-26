from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.services.cedula import is_valid_cedula

LicenseType = Literal["C", "E"]
Base = Literal["Cuenca", "Guayaquil"]


def _check_cedula(cedula: str) -> str:
    cedula = cedula.strip()
    if not is_valid_cedula(cedula):
        raise ValueError("Cédula inválida")
    return cedula


class DriverCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first_name: str = Field(min_length=1, max_length=80)
    last_name: str = Field(min_length=1, max_length=80)
    cedula: str
    phone: str = Field(default="", max_length=20)
    license_type: LicenseType
    license_expires_on: date
    base: Base
    active: bool = True

    @field_validator("cedula")
    @classmethod
    def check_cedula(cls, cedula: str) -> str:
        return _check_cedula(cedula)


class DriverUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first_name: str | None = Field(default=None, min_length=1, max_length=80)
    last_name: str | None = Field(default=None, min_length=1, max_length=80)
    cedula: str | None = None
    phone: str | None = Field(default=None, max_length=20)
    license_type: LicenseType | None = None
    license_expires_on: date | None = None
    base: Base | None = None
    active: bool | None = None

    @field_validator("cedula")
    @classmethod
    def check_cedula(cls, cedula: str | None) -> str | None:
        return None if cedula is None else _check_cedula(cedula)


class DriverOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    first_name: str
    last_name: str
    full_name: str
    cedula: str
    phone: str
    license_type: LicenseType
    license_expires_on: date
    base: Base
    active: bool
    created_at: datetime


class DriverPage(BaseModel):
    items: list[DriverOut]
    total: int
    page: int
    page_size: int
