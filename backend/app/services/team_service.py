from typing import Dict, List, Optional

from sqlalchemy import delete, func, select, update
from sqlalchemy.orm import Session, joinedload

from app.core.deps import OrgContext
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.core.security import hash_password
from app.db.session import utcnow
from app.models import (
    Issue,
    IssueStatus,
    OrganizationMember,
    Project,
    ProjectMember,
    Role,
    User,
)
from app.schemas.common import Page
from app.schemas.issue import IssueOut
from app.schemas.user import (
    MemberCreateRequest,
    MemberUpdateRequest,
    TeamMemberOut,
    WorkloadOut,
)
from app.services import issue_service
from app.services.activity_service import log_activity
from app.services.helpers import avatar_color_for, percent, role_label

ROLE_ORDER = {Role.ADMIN: 0, Role.PROJECT_MANAGER: 1, Role.DEVELOPER: 2}


def _workload_map(db: Session, organization_id: int) -> Dict[int, WorkloadOut]:
    rows = db.execute(
        select(Issue.assignee_id, Issue.status, func.count(Issue.id))
        .where(Issue.organization_id == organization_id, Issue.assignee_id.is_not(None))
        .group_by(Issue.assignee_id, Issue.status)
    ).all()
    buckets: Dict[int, Dict[IssueStatus, int]] = {}
    for user_id, status, count in rows:
        buckets.setdefault(user_id, {})[status] = int(count)

    result: Dict[int, WorkloadOut] = {}
    for user_id, status_counts in buckets.items():
        todo = status_counts.get(IssueStatus.TODO, 0)
        in_progress = status_counts.get(IssueStatus.IN_PROGRESS, 0)
        in_review = status_counts.get(IssueStatus.IN_REVIEW, 0)
        done = status_counts.get(IssueStatus.DONE, 0)
        total = todo + in_progress + in_review + done
        result[user_id] = WorkloadOut(
            assigned_total=total,
            todo=todo,
            in_progress=in_progress,
            in_review=in_review,
            done=done,
            open=total - done,
            completion_rate=percent(done, total),
        )
    return result


def _member_out(membership: OrganizationMember, workloads: Dict[int, WorkloadOut]) -> TeamMemberOut:
    user = membership.user
    return TeamMemberOut(
        id=membership.id,
        user_id=user.id,
        full_name=user.full_name,
        email=user.email,
        avatar_color=user.avatar_color,
        role=membership.role,
        job_title=membership.job_title,
        joined_at=membership.created_at,
        workload=workloads.get(user.id, WorkloadOut()),
    )


def _get_membership(db: Session, organization_id: int, membership_id: int) -> OrganizationMember:
    membership = (
        db.execute(
            select(OrganizationMember)
            .options(joinedload(OrganizationMember.user))
            .where(
                OrganizationMember.id == membership_id,
                OrganizationMember.organization_id == organization_id,
            )
        )
        .scalars()
        .first()
    )
    if membership is None:
        raise NotFoundError("Team member not found.")
    return membership


def _admin_count(db: Session, organization_id: int) -> int:
    return db.execute(
        select(func.count(OrganizationMember.id)).where(
            OrganizationMember.organization_id == organization_id,
            OrganizationMember.role == Role.ADMIN,
        )
    ).scalar_one()


def list_members(db: Session, organization_id: int) -> List[TeamMemberOut]:
    memberships = (
        db.execute(
            select(OrganizationMember)
            .options(joinedload(OrganizationMember.user))
            .where(OrganizationMember.organization_id == organization_id)
        )
        .scalars()
        .all()
    )
    workloads = _workload_map(db, organization_id)
    memberships = sorted(
        memberships,
        key=lambda item: (
            ROLE_ORDER.get(item.role, 9),
            item.user.full_name.lower(),
            item.id,
        ),
    )
    return [_member_out(membership, workloads) for membership in memberships]


def add_member(db: Session, ctx: OrgContext, payload: MemberCreateRequest) -> TeamMemberOut:
    email = payload.email.strip().lower()
    existing = db.execute(select(User.id).where(func.lower(User.email) == email)).first()
    if existing:
        raise ConflictError("A user with this email already exists.")

    user = User(
        email=email,
        full_name=payload.full_name,
        hashed_password=hash_password(payload.password),
        avatar_color=avatar_color_for(email),
    )
    db.add(user)
    db.flush()

    membership = OrganizationMember(
        organization_id=ctx.organization.id,
        user_id=user.id,
        role=payload.role,
        job_title=payload.job_title or role_label(payload.role),
        created_at=utcnow(),
        updated_at=utcnow(),
    )
    db.add(membership)
    db.flush()

    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="member_added",
        entity_type="member",
        entity_id=membership.id,
        message=f"added {user.full_name} to the team as {role_label(membership.role)}",
    )
    db.commit()
    member = _get_membership(db, ctx.organization.id, membership.id)
    return _member_out(member, _workload_map(db, ctx.organization.id))


def update_member(
    db: Session, ctx: OrgContext, membership_id: int, payload: MemberUpdateRequest
) -> TeamMemberOut:
    membership = _get_membership(db, ctx.organization.id, membership_id)
    fields_set = payload.model_fields_set
    if not fields_set:
        return _member_out(membership, _workload_map(db, ctx.organization.id))

    role_changed = False
    if payload.role is not None and payload.role != membership.role:
        if membership.role == Role.ADMIN and _admin_count(db, ctx.organization.id) <= 1:
            raise ConflictError("The workspace must keep at least one admin.")
        membership.role = payload.role
        role_changed = True

    job_title_changed = False
    if "job_title" in fields_set:
        new_title = payload.job_title
        if new_title != membership.job_title:
            membership.job_title = new_title
            job_title_changed = True

    if role_changed:
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="member_role_changed",
            entity_type="member",
            entity_id=membership.id,
            message=f"changed {membership.user.full_name}'s role to {role_label(membership.role)}",
        )
    if role_changed or job_title_changed:
        membership.updated_at = utcnow()
    db.commit()
    membership = _get_membership(db, ctx.organization.id, membership_id)
    return _member_out(membership, _workload_map(db, ctx.organization.id))


def remove_member(db: Session, ctx: OrgContext, membership_id: int) -> None:
    membership = _get_membership(db, ctx.organization.id, membership_id)
    if membership.user_id == ctx.user.id:
        raise BadRequestError("You cannot remove yourself from the workspace.")
    if membership.role == Role.ADMIN and _admin_count(db, ctx.organization.id) <= 1:
        raise ConflictError("The workspace must keep at least one admin.")

    organization_id = ctx.organization.id
    user_id = membership.user_id
    display_name = membership.user.full_name

    org_project_ids = select(Project.id).where(Project.organization_id == organization_id)
    db.execute(
        delete(ProjectMember).where(
            ProjectMember.user_id == user_id, ProjectMember.project_id.in_(org_project_ids)
        )
    )
    # Keep history intact but release the removed member's open work.
    db.execute(
        update(Issue)
        .where(Issue.organization_id == organization_id, Issue.assignee_id == user_id)
        .values(assignee_id=None, updated_at=utcnow())
    )
    log_activity(
        db,
        organization_id=organization_id,
        actor_id=ctx.user.id,
        action="member_removed",
        entity_type="member",
        entity_id=membership.id,
        message=f"removed {display_name} from the team",
    )
    db.delete(membership)
    db.commit()


def member_tasks(
    db: Session,
    organization_id: int,
    membership_id: int,
    *,
    page: int = 1,
    page_size: int = 10,
    status: Optional[IssueStatus] = None,
) -> Page[IssueOut]:
    membership = _get_membership(db, organization_id, membership_id)
    return issue_service.list_issues(
        db,
        organization_id,
        page=page,
        page_size=page_size,
        assignee_id=membership.user_id,
        status=status,
    )
