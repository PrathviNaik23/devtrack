from typing import Optional

from pydantic import BaseModel, EmailStr, Field, field_validator

from app.schemas.user import TokenResponse  # noqa: F401  (re-exported for API docs)


class RegisterRequest(BaseModel):
    full_name: str = Field(min_length=2, max_length=100, examples=["Alex Morgan"])
    email: EmailStr = Field(examples=["alex@company.com"])
    password: str = Field(min_length=8, max_length=128, examples=["StrongPass123!"])
    organization_name: Optional[str] = Field(default=None, min_length=2, max_length=100)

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

    @field_validator("organization_name")
    @classmethod
    def clean_org(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        value = " ".join(value.split())
        if len(value) < 2:
            raise ValueError("Organization name must contain at least 2 characters.")
        return value


class LoginRequest(BaseModel):
    email: EmailStr = Field(examples=["demo@devtrack.dev"])
    password: str = Field(min_length=1, max_length=128, examples=["Demo123!"])

    @field_validator("email")
    @classmethod
    def clean_email(cls, value: str) -> str:
        return value.strip().lower()
