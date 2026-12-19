import type { ReactNode } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bug,
  Circle,
  Flame,
  Minus,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import type {
  IssuePriority,
  IssueStatus,
  IssueType,
  ProjectStatus,
  Role,
  SprintStatus,
} from '../../types';
import {
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPE_LABELS,
  PROJECT_STATUS_LABELS,
  ROLE_LABELS,
  SPRINT_STATUS_LABELS,
  cn,
} from '../../utils/format';

export type Tone = 'slate' | 'blue' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';

const TONES: Record<Tone, string> = {
  slate: 'border-slate-400/20 bg-slate-400/10 text-slate-300',
  blue: 'border-electric/25 bg-electric/10 text-electric-400',
  violet: 'border-violet/25 bg-violet/10 text-violet-300',
  emerald: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300',
  amber: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  rose: 'border-rose-400/25 bg-rose-400/10 text-rose-300',
  cyan: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300',
};

const BASE =
  'inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[11px] font-medium leading-5';

export function Badge({
  children,
  tone = 'slate',
  className,
  dot = false,
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span className={cn(BASE, TONES[tone], className)}>
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true" />}
      {children}
    </span>
  );
}

const STATUS_STYLES: Record<IssueStatus, { tone: Tone; dot: string }> = {
  todo: { tone: 'slate', dot: 'bg-slate-400' },
  in_progress: { tone: 'blue', dot: 'bg-electric-400' },
  in_review: { tone: 'violet', dot: 'bg-violet-400' },
  done: { tone: 'emerald', dot: 'bg-emerald-400' },
};

export function StatusBadge({ status, className }: { status: IssueStatus; className?: string }) {
  const style = STATUS_STYLES[status];
  return (
    <span className={cn(BASE, TONES[style.tone], className)}>
      <span className={cn('h-1.5 w-1.5 rounded-full', style.dot)} aria-hidden="true" />
      {ISSUE_STATUS_LABELS[status]}
    </span>
  );
}

const PRIORITY_STYLES: Record<IssuePriority, { tone: Tone; icon: LucideIcon }> = {
  low: { tone: 'slate', icon: ArrowDown },
  medium: { tone: 'cyan', icon: Minus },
  high: { tone: 'amber', icon: ArrowUp },
  urgent: { tone: 'rose', icon: Flame },
};

export function PriorityBadge({ priority, className }: { priority: IssuePriority; className?: string }) {
  const style = PRIORITY_STYLES[priority];
  const Icon = style.icon;
  return (
    <span className={cn(BASE, TONES[style.tone], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {ISSUE_PRIORITY_LABELS[priority]}
    </span>
  );
}

const TYPE_STYLES: Record<IssueType, { tone: Tone; icon: LucideIcon }> = {
  bug: { tone: 'rose', icon: Bug },
  feature: { tone: 'blue', icon: Sparkles },
  improvement: { tone: 'emerald', icon: TrendingUp },
  tech_debt: { tone: 'violet', icon: Wrench },
};

export function TypeIcon({ type, className }: { type: IssueType; className?: string }) {
  const Icon = TYPE_STYLES[type].icon;
  return <Icon className={cn('h-3.5 w-3.5', className)} aria-hidden="true" />;
}

export function TypeBadge({ type, className }: { type: IssueType; className?: string }) {
  const style = TYPE_STYLES[type];
  const Icon = style.icon;
  return (
    <span className={cn(BASE, TONES[style.tone], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {ISSUE_TYPE_LABELS[type]}
    </span>
  );
}

const PROJECT_STATUS_TONES: Record<ProjectStatus, Tone> = {
  planning: 'violet',
  active: 'emerald',
  on_hold: 'amber',
  completed: 'cyan',
};

export function ProjectStatusBadge({ status }: { status: ProjectStatus }) {
  return (
    <Badge tone={PROJECT_STATUS_TONES[status]} dot>
      {PROJECT_STATUS_LABELS[status]}
    </Badge>
  );
}

const SPRINT_STATUS_TONES: Record<SprintStatus, Tone> = {
  planned: 'slate',
  active: 'blue',
  completed: 'emerald',
};

export function SprintStatusBadge({ status }: { status: SprintStatus }) {
  return (
    <Badge tone={SPRINT_STATUS_TONES[status]} dot>
      {SPRINT_STATUS_LABELS[status]}
    </Badge>
  );
}

const ROLE_TONES: Record<Role, Tone> = {
  admin: 'violet',
  project_manager: 'blue',
  developer: 'slate',
};

const ROLE_ICONS: Record<Role, LucideIcon> = {
  admin: ShieldCheck,
  project_manager: Sparkles,
  developer: Circle,
};

export function RoleBadge({ role, className }: { role: Role; className?: string }) {
  const Icon = ROLE_ICONS[role];
  return (
    <span className={cn(BASE, TONES[ROLE_TONES[role]], className)}>
      <Icon className="h-3 w-3" aria-hidden="true" />
      {ROLE_LABELS[role]}
    </span>
  );
}
