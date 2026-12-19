from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import OrgContext, get_current_context
from app.db.session import get_db
from app.schemas.analytics import AnalyticsOverview
from app.services import analytics_service

router = APIRouter(prefix="/analytics", tags=["Analytics"])


@router.get(
    "/overview",
    response_model=AnalyticsOverview,
    summary="Dashboard and analytics data calculated from organization records",
)
def get_overview(
    project_id: Optional[int] = Query(None, description="Optional project filter"),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> AnalyticsOverview:
    return analytics_service.get_overview(db, ctx.organization.id, project_id=project_id)
