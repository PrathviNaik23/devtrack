from typing import List

from pydantic import BaseModel

from app.schemas.activity import ActivityOut


class AnalyticsSummary(BaseModel):
    total_projects: int
    total_tasks: int
    open_issues: int
    completed_tasks: int
    active_sprints: int
    team_productivity: float
    team_members: int


class CountItem(BaseModel):
    name: str
    value: int


class StatusCountItem(CountItem):
    status: str


class PriorityCountItem(CountItem):
    priority: str


class TypeCountItem(CountItem):
    type: str


class ProjectProgressItem(BaseModel):
    id: int
    name: str
    key: str
    progress: float
    total: int
    done: int


class CompletedVsPending(BaseModel):
    completed: int
    pending: int


class SprintCompletionRate(BaseModel):
    total_sprints: int
    completed_sprints: int
    rate: float


class DeveloperWorkloadItem(BaseModel):
    user_id: int
    name: str
    avatar_color: str
    role: str
    todo: int
    in_progress: int
    in_review: int
    done: int
    total: int
    open: int


class AnalyticsOverview(BaseModel):
    summary: AnalyticsSummary
    task_distribution: List[StatusCountItem]
    project_progress: List[ProjectProgressItem]
    priority_distribution: List[PriorityCountItem]
    completed_vs_pending: CompletedVsPending
    issues_by_priority: List[PriorityCountItem]
    type_distribution: List[TypeCountItem]
    sprint_completion_rate: SprintCompletionRate
    developer_workload: List[DeveloperWorkloadItem]
    recent_activities: List[ActivityOut]
