from datetime import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.models.enums import Role
from app.schemas.common import ORMModel


class UserBrief(ORMModel):
    id: int
    email: str
    full_name: str
    avatar_color: str


class OrganizationOut(ORMModel):
    id: int
    name: str
    slug: str


class UserMe(UserBrief):
    role: Role
    job_title: Optional[str] = None
    organization: OrganizationOut


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserMe


class WorkloadOut(BaseModel):
    assigned_total: int = 0
    todo: int = 0
    in_progress: int = 0
    in_review: int = 0
    done: int = 0
    open: int = 0
    completion_rate: float = 0.0


class TeamMemberOut(BaseModel):
    id: int = Field(description="Organization membership id")
    user_id: int
    full_name: str
    email: str
    avatar_color: str
    role: Role
    job_title: Optional[str] = None
    joined_at: datetime
    workload: WorkloadOut


class MemberCreateRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    role: Role = Role.DEVELOPER
    job_title: Optional[str] = Field(default=None, max_length=100)

    @field_validator("full_name")
    @classmethod
    def clean_name(cls, value: str) -> str:
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Full name must contain at least 2 characters.")
        return value

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("job_title")
    @classmethod
    def clean_job_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = value.strip()
        return value or None


class MemberUpdateRequest(BaseModel):
    role: Optional[Role] = None
    job_title: Optional[str] = Field(default=None, max_length=100)

    @field_validator("job_title")
    @classmethod
    def clean_job_title(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = value.strip()
        return value or None
