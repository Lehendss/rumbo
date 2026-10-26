from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field

Priority = Literal["low", "medium", "high"]
WorkOrderStatus = Literal["open", "in_progress", "completed", "cancelled"]


class WorkOrderCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    vehicle_id: int
    plan_id: int | None = None
    description: str = Field(min_length=1, max_length=500)
    priority: Priority = "medium"
    assignee_id: int | None = None


class WorkOrderUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    description: str | None = Field(default=None, min_length=1, max_length=500)
    priority: Priority | None = None
    assignee_id: int | None = None
    plan_id: int | None = None
    labor_usd: Decimal | None = Field(default=None, ge=0, decimal_places=2)
    parts_usd: Decimal | None = Field(default=None, ge=0, decimal_places=2)


class WorkOrderTransition(BaseModel):
    to: Literal["in_progress", "completed", "cancelled"]
    # Al completar una orden vinculada a un plan: kilometraje del vehículo en el taller.
    odometer_km: int | None = Field(default=None, ge=0)


class MechanicOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str


class WorkOrderOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    number: int
    code: str
    vehicle_id: int
    plate: str
    plan_id: int | None
    description: str
    priority: Priority
    status: WorkOrderStatus
    assignee_id: int | None
    assignee_name: str | None
    labor_usd: Decimal
    parts_usd: Decimal
    total_usd: Decimal
    opened_at: datetime
    started_at: datetime | None
    completed_at: datetime | None
    cancelled_at: datetime | None

    @classmethod
    def from_model(cls, order) -> "WorkOrderOut":
        return cls(
            **{field: getattr(order, field) for field in _MODEL_FIELDS},
            plate=order.vehicle.plate,
            assignee_name=order.assignee.name if order.assignee else None,
            total_usd=order.labor_usd + order.parts_usd,
        )


class WorkOrderPage(BaseModel):
    items: list[WorkOrderOut]
    total: int
    page: int
    page_size: int


_MODEL_FIELDS = (
    "id",
    "number",
    "code",
    "vehicle_id",
    "plan_id",
    "description",
    "priority",
    "status",
    "assignee_id",
    "labor_usd",
    "parts_usd",
    "opened_at",
    "started_at",
    "completed_at",
    "cancelled_at",
)
