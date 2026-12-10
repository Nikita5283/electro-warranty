from datetime import datetime
from typing import Optional
from pydantic import BaseModel, Field, ConfigDict


class CreateCellSchema(BaseModel):
    code: str = Field(..., min_length=1, max_length=20, description="Код ячейки постамата, например A-101")


class CellActionSchema(BaseModel):
    request_id: str = Field(..., min_length=1, max_length=8, description="ID заявки из request-service")


class CellOut(BaseModel):
    id: str
    code: str
    status: str
    request_id: str | None = None

    model_config = ConfigDict(from_attributes=True)


class AuditLogOut(BaseModel):
    id: str
    entity: str
    entity_id: str
    action: str
    old_value: Optional[str] = None
    new_value: Optional[str] = None
    changed_by: Optional[str] = None
    changed_at: datetime

    model_config = ConfigDict(from_attributes=True)
