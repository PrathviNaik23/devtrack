from datetime import datetime
from typing import Optional

from pydantic import BaseModel

from app.schemas.project import ProjectBrief
from app.schemas.user import UserBrief


class ActivityOut(BaseModel):
    id: int
    action: str
    message: str
    entity_type: str
    entity_id: Optional[int] = None
    project: Optional[ProjectBrief] = None
    actor: Optional[UserBrief] = None
    issue_key: Optional[str] = None
    created_at: datetime
