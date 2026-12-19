from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import MANAGERS, OrgContext, get_current_context, require_roles
from app.db.session import get_db
from app.models import ProjectStatus
from app.schemas.common import Page
from app.schemas.project import (
    ProjectCreateRequest,
    ProjectMembersUpdateRequest,
    ProjectOut,
    ProjectUpdateRequest,
)
from app.services import project_service

router = APIRouter(prefix="/projects", tags=["Projects"])


@router.get("", response_model=Page[ProjectOut], summary="List projects with filters and pagination")
def list_projects(
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=100),
    status: Optional[ProjectStatus] = Query(None),
    search: Optional[str] = Query(None, max_length=100),
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> Page[ProjectOut]:
    return project_service.list_projects(
        db, ctx.organization.id, page=page, page_size=page_size, status=status, search=search
    )


@router.post(
    "",
    response_model=ProjectOut,
    status_code=status.HTTP_201_CREATED,
    summary="Create a project (admin or project manager)",
)
def create_project(
    payload: ProjectCreateRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return project_service.create_project(db, ctx, payload)


@router.get("/{project_id}", response_model=ProjectOut, summary="Get project details")
def get_project(
    project_id: int,
    ctx: OrgContext = Depends(get_current_context),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return project_service.get_project(db, ctx.organization.id, project_id)


@router.patch(
    "/{project_id}",
    response_model=ProjectOut,
    summary="Update a project (admin or project manager)",
)
def update_project(
    project_id: int,
    payload: ProjectUpdateRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return project_service.update_project(db, ctx, project_id, payload)


@router.put(
    "/{project_id}/members",
    response_model=ProjectOut,
    summary="Replace the project team (admin or project manager)",
)
def update_project_members(
    project_id: int,
    payload: ProjectMembersUpdateRequest,
    ctx: OrgContext = Depends(require_roles(*MANAGERS)),
    db: Session = Depends(get_db),
) -> ProjectOut:
    return project_service.update_project_members(db, ctx, project_id, payload)


@router.delete(
    "/{project_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete a project and its issues and sprints (admin only)",
)
def delete_project(
    project_id: int,
    ctx: OrgContext = Depends(require_roles(*MANAGERS[:1])),
    db: Session = Depends(get_db),
) -> None:
    project_service.delete_project(db, ctx, project_id)
