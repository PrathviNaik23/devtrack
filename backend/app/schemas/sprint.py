from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.enums import SprintStatus
from app.schemas.issue import IssueOut
from app.schemas.project import ProjectBrief


class SprintCreateRequest(BaseModel):
    project_id: int
    name: str = Field(min_length=2, max_length=120, examples=["Sprint 26 · Search & personalization"])
    goal: str = Field(default="", max_length=2000)
    start_date: date
    end_date: date

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Sprint name must contain at least 2 characters.")
        return value

    @field_validator("goal")
    @classmethod
    def clean_goal(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def validate_dates(self):
        if self.end_date < self.start_date:
            raise ValueError("Sprint end date cannot be before its start date.")
        return self


class SprintUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    goal: Optional[str] = Field(default=None, max_length=2000)
    start_date: Optional[date] = None
    end_date: Optional[date] = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Sprint name must contain at least 2 characters.")
        return value

    @field_validator("goal")
    @classmethod
    def clean_goal(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if value is not None else None


class SprintAddIssuesRequest(BaseModel):
    issue_ids: List[int] = Field(min_length=1, max_length=100)


class SprintOut(BaseModel):
    id: int
    name: str
    goal: str
    status: SprintStatus
    start_date: date
    end_date: date
    project: ProjectBrief
    total_issues: int
    completed_issues: int
    remaining_issues: int
    progress: float
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None


class SprintDetailOut(SprintOut):
    issues: List[IssueOut] = Field(default_factory=list)
