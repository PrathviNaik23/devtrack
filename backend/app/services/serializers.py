"""ORM to API-schema converters used by all services."""

from typing import Optional

from app.models import ActivityLog, Issue, Project, ProjectMember, Sprint, SprintIssue, User
from app.schemas.activity import ActivityOut
from app.schemas.issue import IssueOut, SprintBrief
from app.schemas.project import ProjectBrief, ProjectOut
from app.schemas.sprint import SprintOut
from app.schemas.user import OrganizationOut, UserBrief, UserMe
from app.services.helpers import percent


def user_brief(user: User) -> UserBrief:
    return UserBrief(id=user.id, email=user.email, full_name=user.full_name, avatar_color=user.avatar_color)


def user_me(membership) -> UserMe:
    user = membership.user
    org = membership.organization
    return UserMe(
        id=user.id,
        email=user.email,
        full_name=user.full_name,
        avatar_color=user.avatar_color,
        role=membership.role,
        job_title=membership.job_title,
        organization=OrganizationOut(id=org.id, name=org.name, slug=org.slug),
    )


def project_brief(project: Project) -> ProjectBrief:
    return ProjectBrief(id=project.id, name=project.name, key=project.key)


def sprint_brief(sprint: Sprint) -> SprintBrief:
    return SprintBrief(id=sprint.id, name=sprint.name, status=sprint.status)


def issue_out(issue: Issue) -> IssueOut:
    sprint = issue.sprint
    return IssueOut(
        id=issue.id,
        key=issue.issue_key,
        title=issue.title,
        description=issue.description,
        type=issue.type,
        priority=issue.priority,
        status=issue.status,
        project=project_brief(issue.project),
        assignee=user_brief(issue.assignee) if issue.assignee else None,
        reporter=user_brief(issue.reporter),
        sprint=sprint_brief(sprint) if sprint else None,
        created_at=issue.created_at,
        updated_at=issue.updated_at,
        due_date=issue.due_date,
        completed_at=issue.completed_at,
    )


def project_out(project: Project, total: int, completed: int) -> ProjectOut:
    members = sorted(
        (link.user for link in project.members if link.user is not None),
        key=lambda member: member.full_name.lower(),
    )
    return ProjectOut(
        id=project.id,
        name=project.name,
        key=project.key,
        description=project.description,
        status=project.status,
        start_date=project.start_date,
        end_date=project.end_date,
        created_at=project.created_at,
        updated_at=project.updated_at,
        creator=user_brief(project.creator),
        members=[user_brief(member) for member in members],
        total_issues=total,
        completed_issues=completed,
        open_issues=max(total - completed, 0),
        progress=percent(completed, total),
    )


def sprint_out(sprint: Sprint, total: int, completed: int) -> SprintOut:
    return SprintOut(
        id=sprint.id,
        name=sprint.name,
        goal=sprint.goal,
        status=sprint.status,
        start_date=sprint.start_date,
        end_date=sprint.end_date,
        project=project_brief(sprint.project),
        total_issues=total,
        completed_issues=completed,
        remaining_issues=max(total - completed, 0),
        progress=percent(completed, total),
        created_at=sprint.created_at,
        updated_at=sprint.updated_at,
        completed_at=sprint.completed_at,
    )


def activity_out(entry: ActivityLog) -> ActivityOut:
    return ActivityOut(
        id=entry.id,
        action=entry.action,
        message=entry.message,
        entity_type=entry.entity_type,
        entity_id=entry.entity_id,
        project=project_brief(entry.project) if entry.project else None,
        actor=user_brief(entry.actor) if entry.actor else None,
        issue_key=entry.issue_key,
        created_at=entry.created_at,
    )
