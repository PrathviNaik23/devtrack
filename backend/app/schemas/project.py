from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator, model_validator

from app.models.enums import ProjectStatus
from app.schemas.common import ORMModel
from app.schemas.user import UserBrief


class ProjectBrief(ORMModel):
    id: int
    name: str
    key: str


class ProjectCreateRequest(BaseModel):
    name: str = Field(min_length=2, max_length=140, examples=["Atlas Commerce Platform"])
    key: str = Field(min_length=2, max_length=8, examples=["ATL"], description="Short uppercase project key.")
    description: str = Field(default="", max_length=3000)
    status: ProjectStatus = ProjectStatus.PLANNING
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    member_ids: List[int] = Field(default_factory=list)

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Project name must contain at least 2 characters.")
        return value

    @field_validator("key")
    @classmethod
    def clean_key(cls, value: str) -> str:
        value = value.strip().upper()
        if not value.isalnum() or not value[0].isalpha() or not 2 <= len(value) <= 8:
            raise ValueError("Key must be 2-8 characters, start with a letter, and contain only letters and numbers.")
        return value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: str) -> str:
        return value.strip()

    @model_validator(mode="after")
    def validate_dates(self):
        if self.start_date and self.end_date and self.end_date < self.start_date:
            raise ValueError("End date cannot be before start date.")
        return self


class ProjectUpdateRequest(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=140)
    description: Optional[str] = Field(default=None, max_length=3000)
    status: Optional[ProjectStatus] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    member_ids: Optional[List[int]] = None

    @field_validator("name")
    @classmethod
    def clean_name(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Project name must contain at least 2 characters.")
        return value

    @field_validator("description")
    @classmethod
    def clean_description(cls, value: Optional[str]) -> Optional[str]:
        return value.strip() if value is not None else None


class ProjectMembersUpdateRequest(BaseModel):
    user_ids: List[int] = Field(default_factory=list, max_length=100)


class ProjectOut(BaseModel):
    id: int
    name: str
    key: str
    description: str
    status: ProjectStatus
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    created_at: datetime
    updated_at: datetime
    creator: UserBrief
    members: List[UserBrief]
    total_issues: int
    completed_issues: int
    open_issues: int
    progress: float
