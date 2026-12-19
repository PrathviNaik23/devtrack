"""Small shared helpers for deterministic avatars, labels and activity text."""

from typing import Dict

from app.models.enums import (
    ISSUE_PRIORITY_LABELS,
    ISSUE_STATUS_LABELS,
    ISSUE_TYPE_LABELS,
    IssuePriority,
    IssueStatus,
    IssueType,
    ProjectStatus,
    Role,
    SprintStatus,
)

AVATAR_PALETTE = [
    "#4F8CFF",
    "#8B5CF6",
    "#22C55E",
    "#F59E0B",
    "#EC4899",
    "#06B6D4",
    "#F97316",
    "#A3E635",
    "#E879F9",
    "#60A5FA",
]

ROLE_LABELS: Dict[Role, str] = {
    Role.ADMIN: "Admin",
    Role.PROJECT_MANAGER: "Project Manager",
    Role.DEVELOPER: "Developer",
}

PROJECT_STATUS_LABELS: Dict[ProjectStatus, str] = {
    ProjectStatus.PLANNING: "Planning",
    ProjectStatus.ACTIVE: "Active",
    ProjectStatus.ON_HOLD: "On hold",
    ProjectStatus.COMPLETED: "Completed",
}

SPRINT_STATUS_LABELS: Dict[SprintStatus, str] = {
    SprintStatus.PLANNED: "Planned",
    SprintStatus.ACTIVE: "Active",
    SprintStatus.COMPLETED: "Completed",
}


def avatar_color_for(email: str) -> str:
    return AVATAR_PALETTE[sum(ord(char) for char in email.lower()) % len(AVATAR_PALETTE)]


def role_label(role: Role) -> str:
    return ROLE_LABELS.get(role, role.value)


def project_status_label(status: ProjectStatus) -> str:
    return PROJECT_STATUS_LABELS.get(status, status.value)


def sprint_status_label(status: SprintStatus) -> str:
    return SPRINT_STATUS_LABELS.get(status, status.value)


def status_label(status: IssueStatus) -> str:
    return ISSUE_STATUS_LABELS.get(status, status.value)


def priority_label(priority: IssuePriority) -> str:
    return ISSUE_PRIORITY_LABELS.get(priority, priority.value)


def type_label(issue_type: IssueType) -> str:
    return ISSUE_TYPE_LABELS.get(issue_type, issue_type.value)


def percent(completed: int, total: int) -> float:
    if total <= 0:
        return 0.0
    return round((completed / total) * 100, 1)
