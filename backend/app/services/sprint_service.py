from typing import Dict, Optional, Tuple

from sqlalchemy import case, func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, joinedload

from app.core.deps import OrgContext
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.db.session import utcnow
from app.models import Issue, IssueStatus, Project, Sprint, SprintIssue, SprintStatus
from app.schemas.common import Page
from app.schemas.sprint import (
    SprintAddIssuesRequest,
    SprintCreateRequest,
    SprintDetailOut,
    SprintOut,
    SprintUpdateRequest,
)
from app.services import issue_service
from app.services.activity_service import log_activity
from app.services.helpers import percent
from app.services.serializers import sprint_out


def _sprint_counts(
    db: Session, organization_id: int, sprint_ids: Optional[list] = None
) -> Dict[int, Tuple[int, int]]:
    query = (
        select(
            SprintIssue.sprint_id,
            func.count(Issue.id),
            func.coalesce(func.sum(case((Issue.status == IssueStatus.DONE, 1), else_=0)), 0),
        )
        .join(Issue, Issue.id == SprintIssue.issue_id)
        .where(Issue.organization_id == organization_id)
        .group_by(SprintIssue.sprint_id)
    )
    if sprint_ids is not None:
        if not sprint_ids:
            return {}
        query = query.where(SprintIssue.sprint_id.in_(sprint_ids))
    rows = db.execute(query).all()
    return {row[0]: (int(row[1]), int(row[2])) for row in rows}


def _get_sprint_model(db: Session, organization_id: int, sprint_id: int) -> Sprint:
    sprint = (
        db.execute(
            select(Sprint)
            .options(joinedload(Sprint.project))
            .where(Sprint.id == sprint_id, Sprint.organization_id == organization_id)
        )
        .scalars()
        .first()
    )
    if sprint is None:
        raise NotFoundError("Sprint not found.")
    return sprint


def _get_project(db: Session, organization_id: int, project_id: int) -> Project:
    project = (
        db.execute(
            select(Project).where(
                Project.id == project_id, Project.organization_id == organization_id
            )
        )
        .scalars()
        .first()
    )
    if project is None:
        raise NotFoundError("Project not found.")
    return project


def _ensure_unique_name(
    db: Session,
    project_id: int,
    name: str,
    *,
    exclude_sprint_id: Optional[int] = None,
) -> None:
    query = select(Sprint.id).where(func.lower(Sprint.name) == name.lower(), Sprint.project_id == project_id)
    if exclude_sprint_id is not None:
        query = query.where(Sprint.id != exclude_sprint_id)
    if db.execute(query).first():
        raise ConflictError(f"A sprint named '{name}' already exists in this project.")


def list_sprints(
    db: Session,
    organization_id: int,
    *,
    page: int = 1,
    page_size: int = 12,
    project_id: Optional[int] = None,
    status: Optional[SprintStatus] = None,
) -> Page[SprintOut]:
    conditions = [Sprint.organization_id == organization_id]
    if project_id is not None:
        conditions.append(Sprint.project_id == project_id)
    if status is not None:
        conditions.append(Sprint.status == status)

    total = db.execute(select(func.count(Sprint.id)).where(*conditions)).scalar_one()
    sprints = (
        db.execute(
            select(Sprint)
            .options(joinedload(Sprint.project))
            .where(*conditions)
            .order_by(Sprint.created_at.desc(), Sprint.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .unique()
        .all()
    )
    counts = _sprint_counts(db, organization_id, [sprint.id for sprint in sprints])
    items = [sprint_out(sprint, *counts.get(sprint.id, (0, 0))) for sprint in sprints]
    return Page.create(items, total, page, page_size)


def get_sprint(db: Session, organization_id: int, sprint_id: int) -> SprintDetailOut:
    sprint = _get_sprint_model(db, organization_id, sprint_id)
    issues = issue_service.list_sprint_issues(db, organization_id, sprint.id)
    total = len(issues)
    completed = sum(1 for issue in issues if issue.status == IssueStatus.DONE)
    base = sprint_out(sprint, total, completed)
    return SprintDetailOut(**base.model_dump(), issues=issues)


def create_sprint(db: Session, ctx: OrgContext, payload: SprintCreateRequest) -> SprintDetailOut:
    project = _get_project(db, ctx.organization.id, payload.project_id)
    _ensure_unique_name(db, project.id, payload.name)
    now = utcnow()
    sprint = Sprint(
        organization_id=ctx.organization.id,
        project_id=project.id,
        name=payload.name,
        goal=payload.goal,
        status=SprintStatus.PLANNED,
        start_date=payload.start_date,
        end_date=payload.end_date,
        created_at=now,
        updated_at=now,
    )
    db.add(sprint)
    db.commit()
    return get_sprint(db, ctx.organization.id, sprint.id)


def update_sprint(
    db: Session, ctx: OrgContext, sprint_id: int, payload: SprintUpdateRequest
) -> SprintDetailOut:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    if sprint.status == SprintStatus.COMPLETED:
        raise ConflictError("Completed sprints cannot be edited.")
    data = payload.model_dump(exclude_unset=True)
    if not data:
        return get_sprint(db, ctx.organization.id, sprint_id)

    new_start = data.get("start_date", sprint.start_date) if "start_date" in data else sprint.start_date
    new_end = data.get("end_date", sprint.end_date) if "end_date" in data else sprint.end_date
    if new_start and new_end and new_end < new_start:
        raise BadRequestError("Sprint end date cannot be before its start date.")

    if "name" in data:
        _ensure_unique_name(db, sprint.project_id, data["name"], exclude_sprint_id=sprint.id)

    for field, value in data.items():
        if value is not None:
            setattr(sprint, field, value)
    sprint.updated_at = utcnow()
    db.commit()
    return get_sprint(db, ctx.organization.id, sprint_id)


def start_sprint(db: Session, ctx: OrgContext, sprint_id: int) -> SprintDetailOut:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    if sprint.status != SprintStatus.PLANNED:
        raise ConflictError("Only a planned sprint can be started.")
    active = db.execute(
        select(Sprint.id).where(
            Sprint.project_id == sprint.project_id,
            Sprint.status == SprintStatus.ACTIVE,
            Sprint.id != sprint.id,
        )
    ).first()
    if active:
        raise ConflictError("This project already has an active sprint. Complete it before starting another.")

    now = utcnow()
    sprint.status = SprintStatus.ACTIVE
    sprint.updated_at = now
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="sprint_started",
        entity_type="sprint",
        entity_id=sprint.id,
        project_id=sprint.project_id,
        message=f"started sprint '{sprint.name}'",
        created_at=now,
    )
    db.commit()
    return get_sprint(db, ctx.organization.id, sprint.id)


def complete_sprint(db: Session, ctx: OrgContext, sprint_id: int) -> SprintDetailOut:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    if sprint.status != SprintStatus.ACTIVE:
        raise ConflictError("Only an active sprint can be completed.")

    total, completed = _sprint_counts(db, ctx.organization.id, [sprint.id]).get(sprint.id, (0, 0))
    now = utcnow()
    sprint.status = SprintStatus.COMPLETED
    sprint.completed_at = now
    sprint.updated_at = now
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="sprint_completed",
        entity_type="sprint",
        entity_id=sprint.id,
        project_id=sprint.project_id,
        message=(
            f"completed sprint '{sprint.name}' with {completed} of {total} issues done "
            f"({percent(completed, total)}%)"
        ),
        created_at=now,
    )
    db.commit()
    return get_sprint(db, ctx.organization.id, sprint.id)


def delete_sprint(db: Session, ctx: OrgContext, sprint_id: int) -> None:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    name = sprint.name
    db.delete(sprint)
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="sprint_deleted",
        entity_type="sprint",
        project_id=sprint.project_id,
        message=f"deleted sprint '{name}'",
    )
    db.commit()


def add_issues_to_sprint(
    db: Session, ctx: OrgContext, sprint_id: int, payload: SprintAddIssuesRequest
) -> SprintDetailOut:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    if sprint.status == SprintStatus.COMPLETED:
        raise ConflictError("Issues cannot be changed in a completed sprint.")

    # Keep request order but remove duplicate ids.
    ordered_ids = list(dict.fromkeys(payload.issue_ids))
    issues = (
        db.execute(
            select(Issue).where(Issue.organization_id == ctx.organization.id, Issue.id.in_(ordered_ids))
        )
        .scalars()
        .all()
    )
    issue_by_id = {issue.id: issue for issue in issues}
    missing = [issue_id for issue_id in ordered_ids if issue_id not in issue_by_id]
    if missing:
        raise NotFoundError("One or more issues were not found.")

    for issue in issues:
        if issue.project_id != sprint.project_id:
            raise BadRequestError("Issues must belong to the same project as the sprint.")

    existing_links = (
        db.execute(select(SprintIssue).where(SprintIssue.issue_id.in_(ordered_ids))).scalars().all()
    )
    link_by_issue = {link.issue_id: link for link in existing_links}
    for issue_id in ordered_ids:
        link = link_by_issue.get(issue_id)
        if link is not None:
            if link.sprint_id == sprint.id:
                continue
            raise ConflictError(
                f"Issue {issue_by_id[issue_id].issue_key} is already assigned to another sprint."
            )
        db.add(SprintIssue(sprint_id=sprint.id, issue_id=issue_id))

    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ConflictError("One or more issues were added to another sprint at the same time.") from exc
    return get_sprint(db, ctx.organization.id, sprint.id)


def remove_issue_from_sprint(
    db: Session, ctx: OrgContext, sprint_id: int, issue_id: int
) -> SprintDetailOut:
    sprint = _get_sprint_model(db, ctx.organization.id, sprint_id)
    if sprint.status == SprintStatus.COMPLETED:
        raise ConflictError("Issues cannot be changed in a completed sprint.")
    link = (
        db.execute(
            select(SprintIssue)
            .join(Issue, Issue.id == SprintIssue.issue_id)
            .where(
                SprintIssue.sprint_id == sprint.id,
                SprintIssue.issue_id == issue_id,
                Issue.organization_id == ctx.organization.id,
            )
        )
        .scalars()
        .first()
    )
    if link is None:
        raise NotFoundError("This issue is not part of the sprint.")
    db.delete(link)
    db.commit()
    return get_sprint(db, ctx.organization.id, sprint.id)
