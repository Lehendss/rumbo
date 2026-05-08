from typing import Literal

from pydantic import BaseModel, ConfigDict

Role = Literal["admin", "fleet_manager", "mechanic"]


class LoginIn(BaseModel):
    email: str
    password: str


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    email: str
    role: Role
