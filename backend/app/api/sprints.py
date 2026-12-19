from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import MANAGERS, OrgContext, get_current_context, require_roles
from app.db.session import get_db
from app.models import SprintStatus
from app.schemas.common import Page
from app.schemas.sprint import (
    SprintAddIssuesRequest,
    SprintCreateRequest,
    SprintDetailOut,
    SprintOut,
    SprintUpdateRequest,
)
from app.services import sprint_service

router = APIRouter(prefix="/sprints", tags=["Sprints"])


@router.get("", response_model=Page[SprintOut], summary="List sprints with filters and pagination")
def list_sprints(
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    project_id: Optional[int] = Query(None),
    status: Optional[SprintStatus] = Query(None),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> Page[SprintOut]:
    return sprint_service.list_sprints(
        db, ctx.organization.id, page=page, page_size=page_size, project_id=project_id, status=status
    )


@router.post(
    "",
    response_model=SprintDetailOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a sprint (admin or project manager)",
)
def create_sprint(
    payload: SprintCreateRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.create_sprint(db, ctx, payload)


@router.get("/{sprint_id}", response_model=SprintDetailOut, summary="Get a sprint with its issues")
def get_sprint(
    sprint_id: int,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.get_sprint(db, ctx.organization.id, sprint_id)


@router.patch(
    "/{sprint_id}",
    response_model=SprintDetailOut,
    summary="Update a planned or active sprint (admin or project manager)",
)
def update_sprint(
    sprint_id: int,
    payload: SprintUpdateRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.update_sprint(db, ctx, sprint_id, payload)


@router.delete(
    "/{sprint_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a sprint but keep its issues (admin or project manager)",
)
def delete_sprint(
    sprint_id: int,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> None:
    sprint_service.delete_sprint(db, ctx, sprint_id)


@router.post(
    "/{sprint_id}/start",
    response_model=SprintDetailOut,
    summary="Start a planned sprint (admin or project manager)",
)
def start_sprint(
    sprint_id: int,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.start_sprint(db, ctx, sprint_id)


@router.post(
    "/{sprint_id}/complete",
    response_model=SprintDetailOut,
    summary="Complete an active sprint (admin or project manager)",
)
def complete_sprint(
    sprint_id: int,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.complete_sprint(db, ctx, sprint_id)


@router.post(
    "/{sprint_id}/issues",
    response_model=SprintDetailOut,
    summary="Add issues to a sprint (admin or project manager)",
)
def add_issues(
    sprint_id: int,
    payload: SprintAddIssuesRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.add_issues_to_sprint(db, ctx, sprint_id, payload)


@router.delete(
    "/{sprint_id}/issues/{issue_id}",
    response_model=SprintDetailOut,
    summary="Remove an issue from a sprint (admin or project manager)",
)
def remove_issue(
    sprint_id: int,
    issue_id: int,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> SprintDetailOut:
    return sprint_service.remove_issue_from_sprint(db, ctx, sprint_id, issue_id)
