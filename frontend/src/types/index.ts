export type Role = 'admin' | 'project_manager' | 'developer';

export type ProjectStatus = 'planning' | 'active' | 'on_hold' | 'completed';

export type IssueType = 'bug' | 'feature' | 'improvement' | 'tech_debt';

export type IssuePriority = 'low' | 'medium' | 'high' | 'urgent';

export type IssueStatus = 'todo' | 'in_progress' | 'in_review' | 'done';

export type SprintStatus = 'planned' | 'active' | 'completed';

export interface User {
  id: number;
  email: string;
  full_name: string;
  avatar_color: string;
}

export interface Organization {
  id: number;
  name: string;
  slug: string;
}

export interface CurrentUser extends User {
  role: Role;
  job_title: string | null;
  organization: Organization;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: CurrentUser;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  full_name: string;
  email: string;
  password: string;
  organization_name?: string;
}

export interface ProjectBrief {
  id: number;
  name: string;
  key: string;
}

export interface Project {
  id: number;
  name: string;
  key: string;
  description: string;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  created_at: string;
  updated_at: string;
  creator: User;
  members: User[];
  total_issues: number;
  completed_issues: number;
  open_issues: number;
  progress: number;
}

export interface ProjectPayload {
  name: string;
  key?: string;
  description: string;
  status: ProjectStatus;
  start_date: string | null;
  end_date: string | null;
  member_ids?: number[];
}

export interface SprintBrief {
  id: number;
  name: string;
  status: SprintStatus;
}

export interface Issue {
  id: number;
  key: string;
  title: string;
  description: string;
  type: IssueType;
  priority: IssuePriority;
  status: IssueStatus;
  project: ProjectBrief;
  assignee: User | null;
  reporter: User;
  sprint: SprintBrief | null;
  created_at: string;
  updated_at: string;
  due_date: string | null;
  completed_at: string | null;
}

export interface IssuePayload {
  title: string;
  description: string;
  type: IssueType;
  priority: IssuePriority;
  status: IssueStatus;
  project_id?: number;
  assignee_id: number | null;
  due_date: string | null;
}

export interface Sprint {
  id: number;
  name: string;
  goal: string;
  status: SprintStatus;
  start_date: string;
  end_date: string;
  project: ProjectBrief;
  total_issues: number;
  completed_issues: number;
  remaining_issues: number;
  progress: number;
  created_at: string;
  updated_at: string;
  completed_at: string | null;
}

export interface SprintDetail extends Sprint {
  issues: Issue[];
}

export interface SprintPayload {
  project_id?: number;
  name: string;
  goal: string;
  start_date: string;
  end_date: string;
}

export interface Workload {
  assigned_total: number;
  todo: number;
  in_progress: number;
  in_review: number;
  done: number;
  open: number;
  completion_rate: number;
}

export interface TeamMember {
  id: number;
  user_id: number;
  full_name: string;
  email: string;
  avatar_color: string;
  role: Role;
  job_title: string | null;
  joined_at: string;
  workload: Workload;
}

export interface MemberCreatePayload {
  full_name: string;
  email: string;
  password: string;
  role: Role;
  job_title?: string;
}

export interface MemberUpdatePayload {
  role?: Role;
  job_title?: string | null;
}

export interface Activity {
  id: number;
  action: string;
  message: string;
  entity_type: string;
  entity_id: number | null;
  project: ProjectBrief | null;
  actor: User | null;
  issue_key: string | null;
  created_at: string;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  page_size: number;
  pages: number;
}

export interface AnalyticsSummary {
  total_projects: number;
  total_tasks: number;
  open_issues: number;
  completed_tasks: number;
  active_sprints: number;
  team_productivity: number;
  team_members: number;
}

export interface StatusCount {
  name: string;
  value: number;
  status: IssueStatus;
}

export interface PriorityCount {
  name: string;
  value: number;
  priority: IssuePriority;
}

export interface TypeCount {
  name: string;
  value: number;
  type: IssueType;
}

export interface ProjectProgressItem {
  id: number;
  name: string;
  key: string;
  progress: number;
  total: number;
  done: number;
}

export interface DeveloperWorkloadItem {
  user_id: number;
  name: string;
  avatar_color: string;
  role: Role;
  todo: number;
  in_progress: number;
  in_review: number;
  done: number;
  total: number;
  open: number;
}

export interface AnalyticsOverview {
  summary: AnalyticsSummary;
  task_distribution: StatusCount[];
  project_progress: ProjectProgressItem[];
  priority_distribution: PriorityCount[];
  completed_vs_pending: { completed: number; pending: number };
  issues_by_priority: PriorityCount[];
  type_distribution: TypeCount[];
  sprint_completion_rate: { total_sprints: number; completed_sprints: number; rate: number };
  developer_workload: DeveloperWorkloadItem[];
  recent_activities: Activity[];
}

export interface IssueFilters {
  page?: number;
  page_size?: number;
  search?: string;
  project_id?: number | string;
  status?: IssueStatus | string;
  priority?: IssuePriority | string;
  type?: IssueType | string;
  assignee_id?: number | string;
  unassigned?: boolean;
  sprint_id?: number | string;
}

export interface ProjectFilters {
  page?: number;
  page_size?: number;
  status?: ProjectStatus | string;
  search?: string;
}

export interface SprintFilters {
  page?: number;
  page_size?: number;
  project_id?: number | string;
  status?: SprintStatus | string;
}

export interface ActivityFilters {
  page?: number;
  page_size?: number;
  project_id?: number | string;
  action?: string;
}
