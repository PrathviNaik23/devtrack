from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import ADMIN_ONLY, OrgContext, get_current_context, require_roles
from app.db.session import get_db
from app.models import IssueStatus
from app.schemas.common import Page
from app.schemas.issue import IssueOut
from app.schemas.user import MemberCreateRequest, MemberUpdateRequest, TeamMemberOut
from app.services import team_service

router = APIRouter(prefix="/team", tags=["Team"])


@router.get("/members", response_model=List[TeamMemberOut], summary="List team members and their workload")
def list_members(
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> List[TeamMemberOut]:
    return team_service.list_members(db, ctx.organization.id)


@router.post(
    "/members",
    response_model=TeamMemberOut,
    status_code=status.HTTP_201_CREATED,
    summary="Add a team member (admin only)",
)
def add_member(
    payload: MemberCreateRequest,
    ctx: OrgContext = Depends(require_roles(*ADMIN_ONLY)),
    db: Session = Depends(get_db),
) -> TeamMemberOut:
    return team_service.add_member(db, ctx, payload)


@router.get(
    "/members/{membership_id}/tasks",
    response_model=Page[IssueOut],
    summary="List tasks assigned to a team member",
)
def member_tasks(
    membership_id: int,
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    status_filter: Optional[IssueStatus] = Query(None, alias="status"),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> Page[IssueOut]:
    return team_service.member_tasks(
        db,
        ctx.organization.id,
        membership_id,
        page=page,
        page_size=page_size,
        status=status_filter,
    )


@router.patch(
    "/members/{membership_id}",
    response_model=TeamMemberOut,
    summary="Change a member's role or job title (admin only)",
)
def update_member(
    membership_id: int,
    payload: MemberUpdateRequest,
    ctx: OrgContext = Depends(require_roles(*ADMIN_ONLY)),
    db: Session = Depends(get_db),
) -> TeamMemberOut:
    return team_service.update_member(db, ctx, membership_id, payload)


@router.delete(
    "/members/{membership_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Remove a team member and release their tasks (admin only)",
)
def remove_member(
    membership_id: int,
    ctx: OrgContext = Depends(require_roles(*ADMIN_ONLY)),
    db: Session = Depends(get_db),
) -> None:
    team_service.remove_member(db, ctx, membership_id)
