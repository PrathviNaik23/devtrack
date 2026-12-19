from typing import List, Optional

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session, joinedload

from app.core.deps import OrgContext
from app.core.exceptions import BadRequestError, ConflictError, ForbiddenError, NotFoundError
from app.db.session import utcnow
from app.models import (
    Issue,
    IssuePriority,
    IssueStatus,
    IssueType,
    OrganizationMember,
    Project,
    Role,
    SprintIssue,
    User,
)
from app.schemas.common import Page
from app.schemas.issue import IssueCreateRequest, IssueOut, IssueUpdateRequest
from app.services.activity_service import log_activity
from app.services.helpers import status_label
from app.services.serializers import issue_out

ISSUE_LOAD_OPTIONS = (
    joinedload(Issue.project),
    joinedload(Issue.assignee),
    joinedload(Issue.reporter),
    joinedload(Issue.sprint_assignment).joinedload(SprintIssue.sprint),
)


def _issue_query():
    return select(Issue).options(*ISSUE_LOAD_OPTIONS)


def get_issue_model(db: Session, organization_id: int, issue_id: int) -> Issue:
    issue = (
        db.execute(
            _issue_query().where(Issue.id == issue_id, Issue.organization_id == organization_id)
        )
        .scalars()
        .unique()
        .first()
    )
    if issue is None:
        raise NotFoundError("Issue not found.")
    return issue


def get_issue(db: Session, organization_id: int, issue_id: int) -> IssueOut:
    return issue_out(get_issue_model(db, organization_id, issue_id))


def _validate_assignee(db: Session, organization_id: int, assignee_id: int) -> User:
    membership = (
        db.execute(
            select(OrganizationMember)
            .options(joinedload(OrganizationMember.user))
            .where(
                OrganizationMember.organization_id == organization_id,
                OrganizationMember.user_id == assignee_id,
            )
        )
        .scalars()
        .first()
    )
    if membership is None:
        raise BadRequestError("The assignee must be a member of this organization.")
    return membership.user


def list_issues(
    db: Session,
    organization_id: int,
    *,
    page: int = 1,
    page_size: int = 20,
    search: Optional[str] = None,
    project_id: Optional[int] = None,
    status: Optional[IssueStatus] = None,
    priority: Optional[IssuePriority] = None,
    issue_type: Optional[IssueType] = None,
    assignee_id: Optional[int] = None,
    unassigned: bool = False,
    sprint_id: Optional[int] = None,
) -> Page[IssueOut]:
    conditions = [Issue.organization_id == organization_id]
    if project_id is not None:
        conditions.append(Issue.project_id == project_id)
    if status is not None:
        conditions.append(Issue.status == status)
    if priority is not None:
        conditions.append(Issue.priority == priority)
    if issue_type is not None:
        conditions.append(Issue.type == issue_type)
    if unassigned:
        conditions.append(Issue.assignee_id.is_(None))
    elif assignee_id is not None:
        conditions.append(Issue.assignee_id == assignee_id)
    if search and search.strip():
        pattern = f"%{search.strip().lower()}%"
        conditions.append(
            or_(
                func.lower(Issue.title).like(pattern),
                func.lower(Issue.description).like(pattern),
                func.lower(Issue.issue_key).like(pattern),
            )
        )
    if sprint_id is not None:
        conditions.append(SprintIssue.sprint_id == sprint_id)

    def apply_scope(query):
        query = query.where(*conditions)
        if sprint_id is not None:
            query = query.join(SprintIssue, SprintIssue.issue_id == Issue.id)
        return query

    count_query = apply_scope(select(func.count(Issue.id)))
    total = db.execute(count_query).scalar_one()

    rows = (
        db.execute(
            apply_scope(_issue_query())
            .order_by(Issue.created_at.desc(), Issue.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .unique()
        .all()
    )
    return Page.create([issue_out(row) for row in rows], total, page, page_size)


def list_sprint_issues(db: Session, organization_id: int, sprint_id: int) -> List[IssueOut]:
    rows = (
        db.execute(
            _issue_query()
            .join(SprintIssue, SprintIssue.issue_id == Issue.id)
            .where(Issue.organization_id == organization_id, SprintIssue.sprint_id == sprint_id)
            .order_by(Issue.created_at.desc(), Issue.id.desc())
        )
        .scalars()
        .unique()
        .all()
    )
    return [issue_out(row) for row in rows]


def create_issue(db: Session, ctx: OrgContext, payload: IssueCreateRequest) -> IssueOut:
    project = (
        db.execute(
            select(Project).where(
                Project.id == payload.project_id, Project.organization_id == ctx.organization.id
            )
        )
        .scalars()
        .first()
    )
    if project is None:
        raise NotFoundError("Project not found.")

    assignee = None
    if payload.assignee_id is not None:
        assignee = _validate_assignee(db, ctx.organization.id, payload.assignee_id)

    now = utcnow()
    project.issue_counter += 1
    issue_key = f"{project.key}-{project.issue_counter}"
    issue = Issue(
        organization_id=ctx.organization.id,
        project_id=project.id,
        issue_key=issue_key,
        title=payload.title,
        description=payload.description,
        type=payload.type,
        priority=payload.priority,
        status=payload.status,
        assignee_id=assignee.id if assignee else None,
        reporter_id=ctx.user.id,
        due_date=payload.due_date,
        completed_at=now if payload.status == IssueStatus.DONE else None,
        created_at=now,
        updated_at=now,
    )
    db.add(issue)
    project.updated_at = now
    db.flush()

    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="issue_created",
        project_id=project.id,
        issue_id=issue.id,
        issue_key=issue.issue_key,
        entity_id=issue.id,
        message=f"created issue {issue.issue_key}: {issue.title}",
        created_at=now,
    )
    if assignee is not None:
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="task_assigned",
            project_id=project.id,
            issue_id=issue.id,
            issue_key=issue.issue_key,
            entity_id=issue.id,
            message=f"assigned {issue.issue_key} to {assignee.full_name}",
            created_at=now,
        )
    db.commit()
    return get_issue(db, ctx.organization.id, issue.id)


def update_issue(
    db: Session, ctx: OrgContext, issue_id: int, payload: IssueUpdateRequest
) -> IssueOut:
    issue = get_issue_model(db, ctx.organization.id, issue_id)
    fields_set = payload.model_fields_set
    if not fields_set:
        return issue_out(issue)

    now = utcnow()
    old_status = issue.status
    old_assignee_id = issue.assignee_id
    old_assignee_name = issue.assignee.full_name if issue.assignee else None

    new_assignee = None
    assignee_changed = False
    if "assignee_id" in fields_set:
        new_assignee_id = payload.assignee_id
        if new_assignee_id != old_assignee_id:
            if new_assignee_id is not None:
                new_assignee = _validate_assignee(db, ctx.organization.id, new_assignee_id)
            assignee_changed = True

    status_changed = "status" in fields_set and payload.status is not None and payload.status != old_status
    content_changed = False

    comparisons = {
        "title": payload.title if "title" in fields_set else None,
        "description": payload.description if "description" in fields_set else None,
        "type": payload.type if "type" in fields_set else None,
        "priority": payload.priority if "priority" in fields_set else None,
        "due_date": payload.due_date if "due_date" in fields_set else None,
    }
    for field, value in comparisons.items():
        if field in fields_set:
            if value is None and field != "due_date":
                continue
            if getattr(issue, field) != value:
                setattr(issue, field, value)
                content_changed = True

    if status_changed:
        issue.status = payload.status
        issue.completed_at = now if payload.status == IssueStatus.DONE else None
    if assignee_changed:
        # Set the relationship as well as the foreign key so the loaded object is never stale.
        issue.assignee = new_assignee
        issue.assignee_id = payload.assignee_id

    if not (status_changed or assignee_changed or content_changed):
        return issue_out(issue)

    issue.updated_at = now

    if content_changed:
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="issue_updated",
            project_id=issue.project_id,
            issue_id=issue.id,
            issue_key=issue.issue_key,
            entity_id=issue.id,
            message=f"updated issue {issue.issue_key}: {issue.title}",
            created_at=now,
        )
    if status_changed:
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="status_changed",
            project_id=issue.project_id,
            issue_id=issue.id,
            issue_key=issue.issue_key,
            entity_id=issue.id,
            message=(
                f"moved {issue.issue_key} from {status_label(old_status)} "
                f"to {status_label(payload.status)}"
            ),
            created_at=now,
        )
    if assignee_changed:
        if payload.assignee_id is None:
            message = f"unassigned {issue.issue_key}" + (
                f" from {old_assignee_name}" if old_assignee_name else ""
            )
        else:
            message = f"assigned {issue.issue_key} to {new_assignee.full_name if new_assignee else ''}".strip()
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="task_assigned",
            project_id=issue.project_id,
            issue_id=issue.id,
            issue_key=issue.issue_key,
            entity_id=issue.id,
            message=message,
            created_at=now,
        )

    db.commit()
    return get_issue(db, ctx.organization.id, issue.id)


def can_delete_issue(ctx: OrgContext, issue: Issue) -> bool:
    return ctx.role in (Role.ADMIN, Role.PROJECT_MANAGER) or issue.reporter_id == ctx.user.id


def delete_issue(db: Session, ctx: OrgContext, issue_id: int) -> None:
    issue = get_issue_model(db, ctx.organization.id, issue_id)
    if not can_delete_issue(ctx, issue):
        raise ForbiddenError("Only admins, project managers, or the reporter can delete this issue.")

    label = f"{issue.issue_key}: {issue.title}"
    project_id = issue.project_id
    db.delete(issue)
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="issue_deleted",
        project_id=project_id,
        issue_id=None,
        issue_key=None,
        entity_type="issue",
        message=f"deleted issue {label}",
    )
    db.commit()
