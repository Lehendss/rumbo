from datetime import date

from pydantic import BaseModel, ConfigDict


class AssignmentCreate(BaseModel):
    driver_id: int
    vehicle_id: int
    starts_on: date | None = None


class AssignmentEnd(BaseModel):
    ends_on: date | None = None


class AssignmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    driver_id: int
    driver_name: str
    vehicle_id: int
    plate: str
    starts_on: date
    ends_on: date | None

    @classmethod
    def from_model(cls, assignment) -> "AssignmentOut":
        return cls(
            id=assignment.id,
            driver_id=assignment.driver_id,
            driver_name=assignment.driver.full_name,
            vehicle_id=assignment.vehicle_id,
            plate=assignment.vehicle.plate,
            starts_on=assignment.starts_on,
            ends_on=assignment.ends_on,
        )
