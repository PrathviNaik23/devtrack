import enum


class Role(str, enum.Enum):
    ADMIN = "admin"
    PROJECT_MANAGER = "project_manager"
    DEVELOPER = "developer"


class ProjectStatus(str, enum.Enum):
    PLANNING = "planning"
    ACTIVE = "active"
    ON_HOLD = "on_hold"
    COMPLETED = "completed"


class IssueType(str, enum.Enum):
    BUG = "bug"
    FEATURE = "feature"
    IMPROVEMENT = "improvement"
    TECH_DEBT = "tech_debt"


class IssuePriority(str, enum.Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    URGENT = "urgent"


class IssueStatus(str, enum.Enum):
    TODO = "todo"
    IN_PROGRESS = "in_progress"
    IN_REVIEW = "in_review"
    DONE = "done"


class SprintStatus(str, enum.Enum):
    PLANNED = "planned"
    ACTIVE = "active"
    COMPLETED = "completed"


ISSUE_STATUS_LABELS = {
    IssueStatus.TODO: "To Do",
    IssueStatus.IN_PROGRESS: "In Progress",
    IssueStatus.IN_REVIEW: "In Review",
    IssueStatus.DONE: "Done",
}

ISSUE_PRIORITY_LABELS = {
    IssuePriority.LOW: "Low",
    IssuePriority.MEDIUM: "Medium",
    IssuePriority.HIGH: "High",
    IssuePriority.URGENT: "Urgent",
}

ISSUE_TYPE_LABELS = {
    IssueType.BUG: "Bug",
    IssueType.FEATURE: "Feature",
    IssueType.IMPROVEMENT: "Improvement",
    IssueType.TECH_DEBT: "Technical debt",
}
