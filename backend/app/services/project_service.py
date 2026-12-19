from typing import Dict, Iterable, List, Optional, Set, Tuple

from sqlalchemy import case, func, or_, select
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.deps import OrgContext
from app.core.exceptions import BadRequestError, ConflictError, NotFoundError
from app.db.session import utcnow
from app.models import Issue, IssueStatus, OrganizationMember, Project, ProjectMember, ProjectStatus
from app.schemas.common import Page
from app.schemas.project import (
    ProjectCreateRequest,
    ProjectMembersUpdateRequest,
    ProjectOut,
    ProjectUpdateRequest,
)
from app.services.activity_service import log_activity
from app.services.serializers import project_out

PROJECT_LOAD_OPTIONS = (
    joinedload(Project.creator),
    selectinload(Project.members).joinedload(ProjectMember.user),
)


def _project_counts(
    db: Session, organization_id: int, project_ids: Optional[List[int]] = None
) -> Dict[int, Tuple[int, int]]:
    query = (
        select(
            Issue.project_id,
            func.count(Issue.id),
            func.coalesce(func.sum(case((Issue.status == IssueStatus.DONE, 1), else_=0)), 0),
        )
        .where(Issue.organization_id == organization_id)
        .group_by(Issue.project_id)
    )
    if project_ids is not None:
        if not project_ids:
            return {}
        query = query.where(Issue.project_id.in_(project_ids))
    rows = db.execute(query).all()
    return {row[0]: (int(row[1]), int(row[2])) for row in rows}


def _get_project_model(db: Session, organization_id: int, project_id: int) -> Project:
    project = (
        db.execute(
            select(Project)
            .options(*PROJECT_LOAD_OPTIONS)
            .where(Project.id == project_id, Project.organization_id == organization_id)
        )
        .scalars()
        .first()
    )
    if project is None:
        raise NotFoundError("Project not found.")
    return project


def _validate_org_users(db: Session, organization_id: int, user_ids: Iterable[int]) -> None:
    ids = set(user_ids)
    if not ids:
        return
    found = set(
        db.execute(
            select(OrganizationMember.user_id).where(
                OrganizationMember.organization_id == organization_id,
                OrganizationMember.user_id.in_(ids),
            )
        )
        .scalars()
        .all()
    )
    if found != ids:
        raise BadRequestError("One or more selected team members are not part of this organization.")


def _sync_members(db: Session, project: Project, user_ids: Iterable[int], creator_id: int) -> None:
    desired: Set[int] = set(user_ids)
    # The creator always stays on the project so ownership is never lost.
    desired.add(creator_id)
    _validate_org_users(db, project.organization_id, desired)

    existing = {link.user_id: link for link in project.members}
    for user_id in sorted(desired - set(existing)):
        project.members.append(ProjectMember(user_id=user_id))
    for user_id in list(set(existing) - desired):
        project.members.remove(existing[user_id])
    db.flush()


def list_projects(
    db: Session,
    organization_id: int,
    *,
    page: int = 1,
    page_size: int = 12,
    status: Optional[ProjectStatus] = None,
    search: Optional[str] = None,
) -> Page[ProjectOut]:
    conditions = [Project.organization_id == organization_id]
    if status is not None:
        conditions.append(Project.status == status)
    if search and search.strip():
        pattern = f"%{search.strip().lower()}%"
        conditions.append(
            or_(
                func.lower(Project.name).like(pattern),
                func.lower(Project.key).like(pattern),
                func.lower(Project.description).like(pattern),
            )
        )

    total = db.execute(select(func.count(Project.id)).where(*conditions)).scalar_one()
    projects = (
        db.execute(
            select(Project)
            .options(*PROJECT_LOAD_OPTIONS)
            .where(*conditions)
            .order_by(Project.created_at.desc(), Project.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .unique()
        .all()
    )
    counts = _project_counts(db, organization_id, [project.id for project in projects])
    items = [
        project_out(project, *counts.get(project.id, (0, 0)))
        for project in projects
    ]
    return Page.create(items, total, page, page_size)


def get_project(db: Session, organization_id: int, project_id: int) -> ProjectOut:
    project = _get_project_model(db, organization_id, project_id)
    total, completed = _project_counts(db, organization_id, [project.id]).get(project.id, (0, 0))
    return project_out(project, total, completed)


def create_project(db: Session, ctx: OrgContext, payload: ProjectCreateRequest) -> ProjectOut:
    existing = db.execute(
        select(Project.id).where(Project.organization_id == ctx.organization.id, Project.key == payload.key)
    ).first()
    if existing:
        raise ConflictError(f"Project key '{payload.key}' is already in use in this organization.")

    project = Project(
        organization_id=ctx.organization.id,
        name=payload.name,
        key=payload.key,
        description=payload.description,
        status=payload.status,
        start_date=payload.start_date,
        end_date=payload.end_date,
        created_by=ctx.user.id,
        issue_counter=100,
    )
    db.add(project)
    db.flush()

    _sync_members(db, project, payload.member_ids, ctx.user.id)
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="project_created",
        entity_type="project",
        entity_id=project.id,
        project_id=project.id,
        message=f"created project {project.key} · {project.name}",
    )
    db.commit()
    return get_project(db, ctx.organization.id, project.id)


def update_project(
    db: Session, ctx: OrgContext, project_id: int, payload: ProjectUpdateRequest
) -> ProjectOut:
    project = _get_project_model(db, ctx.organization.id, project_id)
    data = payload.model_dump(exclude_unset=True)
    member_ids = data.pop("member_ids", None)

    new_start = data.get("start_date", project.start_date) if "start_date" in data else project.start_date
    new_end = data.get("end_date", project.end_date) if "end_date" in data else project.end_date
    if new_start and new_end and new_end < new_start:
        raise BadRequestError("End date cannot be before start date.")

    changed_fields = []
    for field, value in data.items():
        if getattr(project, field) != value:
            setattr(project, field, value)
            changed_fields.append(field)

    if member_ids is not None:
        _sync_members(db, project, member_ids, project.created_by)

    if changed_fields or member_ids is not None:
        project.updated_at = utcnow()
        if "name" in changed_fields:
            message = f"updated project {project.key} · {project.name}"
        elif member_ids is not None and not changed_fields:
            message = f"updated the team on project {project.key}"
        else:
            message = f"updated project {project.key} · {project.name}"
        log_activity(
            db,
            organization_id=ctx.organization.id,
            actor_id=ctx.user.id,
            action="project_updated",
            entity_type="project",
            entity_id=project.id,
            project_id=project.id,
            message=message,
        )
    db.commit()
    return get_project(db, ctx.organization.id, project.id)


def update_project_members(
    db: Session, ctx: OrgContext, project_id: int, payload: ProjectMembersUpdateRequest
) -> ProjectOut:
    project = _get_project_model(db, ctx.organization.id, project_id)
    _sync_members(db, project, payload.user_ids, project.created_by)
    project.updated_at = utcnow()
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="project_updated",
        entity_type="project",
        entity_id=project.id,
        project_id=project.id,
        message=f"updated the team on project {project.key}",
    )
    db.commit()
    return get_project(db, ctx.organization.id, project.id)


def delete_project(db: Session, ctx: OrgContext, project_id: int) -> None:
    project = _get_project_model(db, ctx.organization.id, project_id)
    label = f"{project.key} · {project.name}"
    db.delete(project)
    log_activity(
        db,
        organization_id=ctx.organization.id,
        actor_id=ctx.user.id,
        action="project_deleted",
        entity_type="project",
        project_id=None,
        message=f"deleted project {label}",
    )
    db.commit()
