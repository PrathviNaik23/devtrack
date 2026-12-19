from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import OrgContext, get_current_context
from app.db.session import get_db
from app.models import IssuePriority, IssueStatus, IssueType
from app.schemas.common import Page
from app.schemas.issue import IssueCreateRequest, IssueOut, IssueUpdateRequest
from app.services import issue_service

router = APIRouter(prefix="/issues", tags=["Issues"])


@router.get("", response_model=Page[IssueOut], summary="Search, filter and paginate issues")
def list_issues(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    search: Optional[str] = Query(None, max_length=160),
    project_id: Optional[int] = Query(None),
    status: Optional[IssueStatus] = Query(None),
    priority: Optional[IssuePriority] = Query(None),
    type: Optional[IssueType] = Query(None),
    assignee_id: Optional[int] = Query(None),
    unassigned: bool = Query(False),
    sprint_id: Optional[int] = Query(None),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> Page[IssueOut]:
    return issue_service.list_issues(
        db,
        ctx.organization.id,
        page=page,
        page_size=page_size,
        search=search,
        project_id=project_id,
        status=status,
        priority=priority,
        issue_type=type,
        assignee_id=assignee_id,
        unassigned=unassigned,
        sprint_id=sprint_id,
    )


@router.post(
    "",
    response_model=IssueOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create an issue",
)
def create_issue(
    payload: IssueCreateRequest,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> IssueOut:
    return issue_service.create_issue(db, ctx, payload)


@router.get("/{issue_id}", response_model=IssueOut, summary="Get one issue")
def get_issue(
    issue_id: int,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> IssueOut:
    return issue_service.get_issue(db, ctx.organization.id, issue_id)


@router.patch("/{issue_id}", response_model=IssueOut, summary="Update an issue or change its status")
def update_issue(
    issue_id: int,
    payload: IssueUpdateRequest,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> IssueOut:
    return issue_service.update_issue(db, ctx, issue_id, payload)


@router.delete(
    "/{issue_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete an issue (admin, project manager or reporter)",
)
def delete_issue(
    issue_id: int,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> None:
    issue_service.delete_issue(db, ctx, issue_id)
