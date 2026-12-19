import re
import unicodedata
import uuid
from typing import Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ConflictError, UnauthorizedError
from app.core.security import create_access_token, hash_password, verify_password
from app.models import Organization, OrganizationMember, Role, User
from app.schemas.auth import LoginRequest, RegisterRequest
from app.schemas.user import TokenResponse
from app.services.helpers import avatar_color_for
from app.services.serializers import user_me


def _slugify(value: str) -> str:
    normalised = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", normalised.lower()).strip("-")
    return slug or "workspace"


def _token_response(membership: OrganizationMember) -> TokenResponse:
    return TokenResponse(
        access_token=create_access_token(membership.user_id),
        token_type="bearer",
        user=user_me(membership),
    )


def _membership_for_user(db: Session, user_id: int) -> Optional[OrganizationMember]:
    return (
        db.execute(
            select(OrganizationMember)
            .options(joinedload(OrganizationMember.user), joinedload(OrganizationMember.organization))
            .where(OrganizationMember.user_id == user_id)
            .order_by(OrganizationMember.id.asc())
        )
        .scalars()
        .first()
    )


def register_user(db: Session, payload: RegisterRequest) -> TokenResponse:
    email = payload.email.strip().lower()
    existing = db.execute(select(User).where(func.lower(User.email) == email)).scalars().first()
    if existing is not None:
        raise ConflictError("An account with this email already exists.")

    org_name = payload.organization_name or f"{payload.full_name.split()[0]}'s Workspace"
    base_slug = _slugify(org_name)
    slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"
    while db.execute(select(Organization.id).where(Organization.slug == slug)).first():
        slug = f"{base_slug}-{uuid.uuid4().hex[:6]}"

    organization = Organization(name=org_name, slug=slug)
    user = User(
        email=email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        avatar_color=avatar_color_for(email),
    )
    db.add_all([organization, user])
    db.flush()

    membership = OrganizationMember(
        organization_id=organization.id,
        user_id=user.id,
        role=Role.ADMIN,
        job_title="Workspace Admin",
    )
    db.add(membership)
    db.commit()
    db.refresh(membership)
    membership = _membership_for_user(db, user.id)
    return _token_response(membership)


def login_user(db: Session, payload: LoginRequest) -> TokenResponse:
    email = payload.email.strip().lower()
    user = db.execute(select(User).where(func.lower(User.email) == email)).scalars().first()
    if user is None or not user.is_active or not verify_password(payload.password, user.hashed_password):
        raise UnauthorizedError("Incorrect email or password.")

    membership = _membership_for_user(db, user.id)
    if membership is None:
        raise UnauthorizedError("This account does not belong to an organization.")
    return _token_response(membership)


def refresh_membership(db: Session, user_id: int) -> OrganizationMember:
    membership = _membership_for_user(db, user_id)
    if membership is None:
        raise UnauthorizedError("This account does not belong to an organization.")
    return membership
