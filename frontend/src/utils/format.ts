import type {
  IssuePriority,
  IssueStatus,
  IssueType,
  ProjectStatus,
  Role,
  SprintStatus,
} from '../types';

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  project_manager: 'Project Manager',
  developer: 'Developer',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On hold',
  completed: 'Completed',
};

export const ISSUE_STATUS_LABELS: Record<IssueStatus, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
};

export const ISSUE_PRIORITY_LABELS: Record<IssuePriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
};

export const ISSUE_TYPE_LABELS: Record<IssueType, string> = {
  bug: 'Bug',
  feature: 'Feature',
  improvement: 'Improvement',
  tech_debt: 'Tech debt',
};

export const SPRINT_STATUS_LABELS: Record<SprintStatus, string> = {
  planned: 'Planned',
  active: 'Active',
  completed: 'Completed',
};

export const ISSUE_STATUSES: IssueStatus[] = ['todo', 'in_progress', 'in_review', 'done'];
export const ISSUE_PRIORITIES: IssuePriority[] = ['urgent', 'high', 'medium', 'low'];
export const ISSUE_TYPES: IssueType[] = ['bug', 'feature', 'improvement', 'tech_debt'];
export const PROJECT_STATUSES: ProjectStatus[] = ['planning', 'active', 'on_hold', 'completed'];
export const SPRINT_STATUSES: SprintStatus[] = ['planned', 'active', 'completed'];
export const ROLES: Role[] = ['admin', 'project_manager', 'developer'];

export const STATUS_ACCENT: Record<IssueStatus, string> = {
  todo: '#94A3B8',
  in_progress: '#4F8CFF',
  in_review: '#A78BFA',
  done: '#34D399',
};

export const PRIORITY_ACCENT: Record<IssuePriority, string> = {
  low: '#64748B',
  medium: '#38BDF8',
  high: '#F59E0B',
  urgent: '#FB7185',
};

export const TYPE_ACCENT: Record<IssueType, string> = {
  bug: '#FB7185',
  feature: '#4F8CFF',
  improvement: '#34D399',
  tech_debt: '#A78BFA',
};

export const PROJECT_STATUS_ACCENT: Record<ProjectStatus, string> = {
  planning: '#A78BFA',
  active: '#34D399',
  on_hold: '#F59E0B',
  completed: '#38BDF8',
};

export const SPRINT_STATUS_ACCENT: Record<SprintStatus, string> = {
  planned: '#94A3B8',
  active: '#4F8CFF',
  completed: '#34D399',
};

export const ACTION_LABELS: Record<string, string> = {
  project_created: 'Project created',
  project_updated: 'Project updated',
  project_deleted: 'Project deleted',
  issue_created: 'Issue created',
  issue_updated: 'Issue updated',
  issue_deleted: 'Issue deleted',
  status_changed: 'Status changed',
  task_assigned: 'Task assigned',
  sprint_started: 'Sprint started',
  sprint_completed: 'Sprint completed',
  sprint_deleted: 'Sprint deleted',
  member_added: 'Member added',
  member_role_changed: 'Role changed',
  member_removed: 'Member removed',
};

export function cn(...values: Array<string | false | null | undefined>): string {
  return values.filter(Boolean).join(' ');
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/** Parse a date-time from the API. The API returns UTC without a suffix, so add it. */
export function parseApiDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return new Date(`${value}T00:00:00`);
  }
  const normalised = /[zZ]$|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value}Z`;
  const date = new Date(normalised);
  return Number.isNaN(date.getTime()) ? null : date;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatDate(value: string | null | undefined, withYear = true): string {
  const date = parseApiDate(value);
  if (!date) return 'Not set';
  const base = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return withYear ? `${base}, ${date.getFullYear()}` : base;
}

export function formatDateOnly(value: string | null | undefined, withYear = false): string {
  if (!value) return 'No due date';
  const date = parseApiDate(value);
  if (!date) return 'No due date';
  const base = `${MONTHS[date.getMonth()]} ${date.getDate()}`;
  return withYear ? `${base}, ${date.getFullYear()}` : base;
}

export function formatDateTime(value: string | null | undefined): string {
  const date = parseApiDate(value);
  if (!date) return 'Not set';
  return `${formatDate(value)} · ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

export function formatRelativeTime(value: string | null | undefined): string {
  const date = parseApiDate(value);
  if (!date) return '';
  const diffSeconds = Math.round((Date.now() - date.getTime()) / 1000);
  if (diffSeconds < 45) return 'just now';
  if (diffSeconds < 3600) return `${Math.max(1, Math.round(diffSeconds / 60))}m ago`;
  if (diffSeconds < 86400) return `${Math.round(diffSeconds / 3600)}h ago`;
  if (diffSeconds < 86400 * 7) return `${Math.round(diffSeconds / 86400)}d ago`;
  return formatDate(value, false);
}

export function isOverdue(dueDate: string | null, status: IssueStatus): boolean {
  if (!dueDate || status === 'done') return false;
  const due = parseApiDate(dueDate);
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
}

export function todayISO(): string {
  const date = new Date();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function addDaysISO(days: number): string {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function longDate(isoDate: string): string {
  const date = parseApiDate(isoDate);
  if (!date) return isoDate;
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function toNumber(value: string | null): number | undefined {
  if (!value) return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

export function initialsColor(name: string): string {
  const palette = ['#4F8CFF', '#8B5CF6', '#22C55E', '#F59E0B', '#EC4899', '#06B6D4'];
  return palette[name.length % palette.length];
}
