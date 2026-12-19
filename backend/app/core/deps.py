from dataclasses import dataclass
from typing import Callable, Iterable, Optional

from fastapi import Depends
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.security import decode_access_token
from app.db.session import get_db
from app.models import Organization, OrganizationMember, Role, User

bearer_scheme = HTTPBearer(auto_error=False, description="JWT access token from /api/auth/login")


@dataclass
class OrgContext:
    """The authenticated user together with their active organization and role."""

    user: User
    organization: Organization
    membership: OrganizationMember
    role: Role


def get_current_context(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> OrgContext:
    if credentials is None or not credentials.credentials:
        raise UnauthorizedError("Authentication is required.")
    if credentials.scheme.lower() != "bearer":
        raise UnauthorizedError("Use a Bearer access token.")

    payload = decode_access_token(credentials.credentials)
    try:
        user_id = int(payload["sub"])
    except (TypeError, ValueError) as exc:
        raise UnauthorizedError("The access token is not valid.") from exc

    membership = db.execute(
        select(OrganizationMember)
        .options(joinedload(OrganizationMember.user), joinedload(OrganizationMember.organization))
        .where(OrganizationMember.user_id == user_id)
        .order_by(OrganizationMember.id.asc())
    ).scalars().first()

    if membership is None or not membership.user.is_active:
        raise UnauthorizedError("This account no longer has access.")

    return OrgContext(
        user=membership.user,
        organization=membership.organization,
        membership=membership,
        role=membership.role,
    )


def require_roles(*allowed_roles: Role) -> Callable[..., OrgContext]:
    allowed = set(allowed_roles)

    def dependency(ctx: OrgContext = Depends(get_current_context)) -> OrgContext:
        if ctx.role not in allowed:
            allowed_names = ", ".join(sorted(role.value for role in allowed))
            raise ForbiddenError(
                f"Your role ({ctx.role.value}) cannot do this. Allowed roles: {allowed_names}."
            )
        return ctx

    return dependency


ADMIN_ONLY = (Role.ADMIN,)
MANAGERS = (Role.ADMIN, Role.PROJECT_MANAGER)
ALL_ROLES = (Role.ADMIN, Role.PROJECT_MANAGER, Role.DEVELOPER)


def role_names(roles: Iterable[Role]) -> str:
    return ", ".join(role.value for role in roles)
