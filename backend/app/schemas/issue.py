from datetime import date, datetime
from typing import Optional

from pydantic import BaseModel, Field, field_validator

from app.models.enums import IssuePriority, IssueStatus, IssueType, SprintStatus
from app.schemas.common import ORMModel
from app.schemas.project import ProjectBrief
from app.schemas.user import UserBrief


class SprintBrief(ORMModel):
    id: int
    name: str
    status: SprintStatus


class IssueCreateRequest(BaseModel):
    title: str = Field(min_length=3, max_length=200, examples=["Checkout fails with expired promo code"])
    description: str = Field(default="", max_length=8000)
    type: IssueType = IssueType.FEATURE
    priority: IssuePriority = IssuePriority.MEDIUM
    status: IssueStatus = IssueStatus.TODO
    project_id: int
    assignee_id: Optional[int] = None
    due_date: Optional[date] = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 3:
            raise ValueError("Title must contain at least 3 characters.")
        return value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()


class IssueUpdateRequest(BaseModel):
    title: Optional[str] = Field(default=None, min_length=3, max_length=200)
    description: Optional[str] = Field(default=None, max_length=8000)
    type: Optional[IssueType] = None
    priority: Optional[IssuePriority] = None
    status: Optional[IssueStatus] = None
    assignee_id: Optional[int] = None
    due_date: Optional[date] = None

    @field_validator("title")
    @classmethod
    def clean_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = " ".join(value.split())
        if len(value) < 3:
            raise ValueError("Title must contain at least 3 characters.")
        return value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if value is not None else None


class IssueOut(BaseModel):
    id: int
    key: str
    title: str
    description: str
    type: IssueType
    priority: IssuePriority
    status: IssueStatus
    project: ProjectBrief
    assignee: Optional[UserBrief] = None
    reporter: UserBrief
    sprint: Optional[SprintBrief] = None
    created_at: datetime
    updated_at: datetime
    due_date: Optional[date] = None
    completed_at: Optional[datetime] = None


class IssueStatusUpdateRequest(BaseModel):
    """Dedicated payload for Kanban status moves."""

    status: IssueStatus
