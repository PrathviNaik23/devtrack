from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import OrgContext, get_current_context
from app.db.session import get_db
from app.schemas.activity import ActivityOut
from app.schemas.common import Page
from app.services import activity_service

router = APIRouter(prefix="/activities", tags=["Activity"])


@router.get("", response_model=Page[ActivityOut], summary="List organization activity, newest first")
def list_activities(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    project_id: Optional[int] = Query(None),
    action: Optional[str] = Query(None, max_length=50),
    actor_id: Optional[int] = Query(None),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> Page[ActivityOut]:
    return activity_service.list_activities(
        db,
        ctx.organization.id,
        page=page,
        page_size=page_size,
        project_id=project_id,
        action=action,
        actor_id=actor_id,
    )
