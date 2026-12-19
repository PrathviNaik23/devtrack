from typing import Dict, List, Optional, Tuple

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session, joinedload

from app.core.exceptions import NotFoundError
from app.models import (
    Issue,
    IssuePriority,
    IssueStatus,
    IssueType,
    OrganizationMember,
    Project,
    Role,
    Sprint,
    SprintStatus,
)
from app.schemas.analytics import (
    AnalyticsOverview,
    AnalyticsSummary,
    CompletedVsPending,
    DeveloperWorkloadItem,
    PriorityCountItem,
    ProjectProgressItem,
    SprintCompletionRate,
    StatusCountItem,
    TypeCountItem,
)
from app.services import activity_service
from app.services.helpers import (
    ISSUE_PRIORITY_LABELS,
    ISSUE_STATUS_LABELS,
    ISSUE_TYPE_LABELS,
    percent,
)

ROLE_ORDER = {Role.ADMIN: 0, Role.PROJECT_MANAGER: 1, Role.DEVELOPER: 2}


def get_overview(
    db: Session, organization_id: int, project_id: Optional[int] = None
) -> AnalyticsOverview:
    if project_id is not None:
        project_exists = db.execute(
            select(Project.id).where(Project.id == project_id, Project.organization_id == organization_id)
        ).first()
        if project_exists is None:
            raise NotFoundError("Project not found.")

    issue_conditions = [Issue.organization_id == organization_id]
    sprint_conditions = [Sprint.organization_id == organization_id]
    project_conditions = [Project.organization_id == organization_id]
    if project_id is not None:
        issue_conditions.append(Issue.project_id == project_id)
        sprint_conditions.append(Sprint.project_id == project_id)
        project_conditions.append(Project.id == project_id)

    # --- Issue counts by status -------------------------------------------
    status_rows = db.execute(
        select(Issue.status, func.count(Issue.id)).where(*issue_conditions).group_by(Issue.status)
    ).all()
    status_counts: Dict[IssueStatus, int] = {status: int(count) for status, count in status_rows}
    total_tasks = sum(status_counts.values())
    completed_tasks = status_counts.get(IssueStatus.DONE, 0)
    open_issues = total_tasks - completed_tasks

    task_distribution = [
        StatusCountItem(
            status=status.value,
            name=ISSUE_STATUS_LABELS[status],
            value=status_counts.get(status, 0),
        )
        for status in (
            IssueStatus.TODO,
            IssueStatus.IN_PROGRESS,
            IssueStatus.IN_REVIEW,
            IssueStatus.DONE,
        )
    ]

    # --- Priority and type distributions ----------------------------------
    priority_rows = db.execute(
        select(Issue.priority, func.count(Issue.id)).where(*issue_conditions).group_by(Issue.priority)
    ).all()
    priority_counts = {priority: int(count) for priority, count in priority_rows}
    priority_distribution = [
        PriorityCountItem(
            priority=priority.value,
            name=ISSUE_PRIORITY_LABELS[priority],
            value=priority_counts.get(priority, 0),
        )
        for priority in (
            IssuePriority.URGENT,
            IssuePriority.HIGH,
            IssuePriority.MEDIUM,
            IssuePriority.LOW,
        )
    ]

    type_rows = db.execute(
        select(Issue.type, func.count(Issue.id)).where(*issue_conditions).group_by(Issue.type)
    ).all()
    type_counts = {issue_type: int(count) for issue_type, count in type_rows}
    type_distribution = [
        TypeCountItem(
            type=issue_type.value,
            name=ISSUE_TYPE_LABELS[issue_type],
            value=type_counts.get(issue_type, 0),
        )
        for issue_type in (
            IssueType.BUG,
            IssueType.FEATURE,
            IssueType.IMPROVEMENT,
            IssueType.TECH_DEBT,
        )
    ]

    # --- Project progress --------------------------------------------------
    projects = (
        db.execute(select(Project).where(*project_conditions).order_by(Project.created_at.asc(), Project.id.asc()))
        .scalars()
        .all()
    )
    project_count_rows = db.execute(
        select(
            Issue.project_id,
            func.count(Issue.id),
            func.coalesce(func.sum(case((Issue.status == IssueStatus.DONE, 1), else_=0)), 0),
        )
        .where(*issue_conditions)
        .group_by(Issue.project_id)
    ).all()
    project_counts: Dict[int, Tuple[int, int]] = {
        row[0]: (int(row[1]), int(row[2])) for row in project_count_rows
    }
    project_progress: List[ProjectProgressItem] = []
    for project in projects:
        total, done = project_counts.get(project.id, (0, 0))
        project_progress.append(
            ProjectProgressItem(
                id=project.id,
                name=project.name,
                key=project.key,
                progress=percent(done, total),
                total=total,
                done=done,
            )
        )

    # --- Sprints -----------------------------------------------------------
    total_sprints = db.execute(select(func.count(Sprint.id)).where(*sprint_conditions)).scalar_one()
    completed_sprints = db.execute(
        select(func.count(Sprint.id)).where(*sprint_conditions, Sprint.status == SprintStatus.COMPLETED)
    ).scalar_one()
    active_sprints = db.execute(
        select(func.count(Sprint.id)).where(*sprint_conditions, Sprint.status == SprintStatus.ACTIVE)
    ).scalar_one()

    # --- Team workload -----------------------------------------------------
    memberships = (
        db.execute(
            select(OrganizationMember)
            .options(joinedload(OrganizationMember.user))
            .where(OrganizationMember.organization_id == organization_id)
        )
        .scalars()
        .all()
    )
    memberships = sorted(
        memberships,
        key=lambda item: (ROLE_ORDER.get(item.role, 9), item.user.full_name.lower()),
    )
    workload_rows = db.execute(
        select(Issue.assignee_id, Issue.status, func.count(Issue.id))
        .where(*issue_conditions, Issue.assignee_id.is_not(None))
        .group_by(Issue.assignee_id, Issue.status)
    ).all()
    workload_buckets: Dict[int, Dict[IssueStatus, int]] = {}
    for assignee_id, status, count in workload_rows:
        workload_buckets.setdefault(assignee_id, {})[status] = int(count)

    developer_workload: List[DeveloperWorkloadItem] = []
    for membership in memberships:
        buckets = workload_buckets.get(membership.user_id, {})
        todo = buckets.get(IssueStatus.TODO, 0)
        in_progress = buckets.get(IssueStatus.IN_PROGRESS, 0)
        in_review = buckets.get(IssueStatus.IN_REVIEW, 0)
        done = buckets.get(IssueStatus.DONE, 0)
        total = todo + in_progress + in_review + done
        developer_workload.append(
            DeveloperWorkloadItem(
                user_id=membership.user_id,
                name=membership.user.full_name,
                avatar_color=membership.user.avatar_color,
                role=membership.role.value,
                todo=todo,
                in_progress=in_progress,
                in_review=in_review,
                done=done,
                total=total,
                open=total - done,
            )
        )

    total_projects = len(projects)
    team_productivity = percent(completed_tasks, total_tasks)
    recent = activity_service.recent_activities(
        db, organization_id, limit=6, project_id=project_id
    )

    return AnalyticsOverview(
        summary=AnalyticsSummary(
            total_projects=total_projects,
            total_tasks=total_tasks,
            open_issues=open_issues,
            completed_tasks=completed_tasks,
            active_sprints=int(active_sprints),
            team_productivity=team_productivity,
            team_members=len(memberships),
        ),
        task_distribution=task_distribution,
        project_progress=project_progress,
        priority_distribution=priority_distribution,
        completed_vs_pending=CompletedVsPending(completed=completed_tasks, pending=open_issues),
        issues_by_priority=priority_distribution,
        type_distribution=type_distribution,
        sprint_completion_rate=SprintCompletionRate(
            total_sprints=int(total_sprints),
            completed_sprints=int(completed_sprints),
            rate=percent(int(completed_sprints), int(total_sprints)),
        ),
        developer_workload=developer_workload,
        recent_activities=recent,
    )
