from datetime import datetime
from typing import List, Optional

from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.models import ActivityLog, Project
from app.schemas.activity import ActivityOut
from app.schemas.common import Page
from app.services.serializers import activity_out
from app.db.session import utcnow


def log_activity(
    db: Session,
    *,
    organization_id: int,
    actor_id: Optional[int],
    action: str,
    message: str,
    project_id: Optional[int] = None,
    issue_id: Optional[int] = None,
    issue_key: Optional[str] = None,
    entity_type: str = "issue",
    entity_id: Optional[int] = None,
    created_at: Optional[datetime] = None,
) -> ActivityLog:
    """Add an activity entry to the current transaction. The caller commits."""
    entry = ActivityLog(
        organization_id=organization_id,
        project_id=project_id,
        issue_id=issue_id,
        actor_id=actor_id,
        action=action,
        entity_type=entity_type,
        entity_id=entity_id,
        issue_key=issue_key,
        message=message,
        created_at=created_at or utcnow(),
    )
    db.add(entry)
    return entry


def _base_activity_query(organization_id: int, project_id: Optional[int], action: Optional[str], actor_id: Optional[int]):
    query = select(ActivityLog).where(ActivityLog.organization_id == organization_id)
    if project_id is not None:
        query = query.where(ActivityLog.project_id == project_id)
    if action:
        query = query.where(ActivityLog.action == action)
    if actor_id is not None:
        query = query.where(ActivityLog.actor_id == actor_id)
    return query


def list_activities(
    db: Session,
    organization_id: int,
    *,
    page: int = 1,
    page_size: int = 20,
    project_id: Optional[int] = None,
    action: Optional[str] = None,
    actor_id: Optional[int] = None,
) -> Page[ActivityOut]:
    base = _base_activity_query(organization_id, project_id, action, actor_id)
    total = db.execute(
        base.with_only_columns(func.count(ActivityLog.id)).order_by(None)
    ).scalar_one()
    rows = (
        db.execute(
            base.options(joinedload(ActivityLog.actor), joinedload(ActivityLog.project))
            .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        .scalars()
        .all()
    )
    return Page.create([activity_out(row) for row in rows], total, page, page_size)


def recent_activities(
    db: Session,
    organization_id: int,
    *,
    limit: int = 6,
    project_id: Optional[int] = None,
) -> List[ActivityOut]:
    query = select(ActivityLog).where(ActivityLog.organization_id == organization_id)
    if project_id is not None:
        query = query.where(ActivityLog.project_id == project_id)
    rows = (
        db.execute(
            query.options(joinedload(ActivityLog.actor), joinedload(ActivityLog.project))
            .order_by(ActivityLog.created_at.desc(), ActivityLog.id.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )
    return [activity_out(row) for row in rows]
