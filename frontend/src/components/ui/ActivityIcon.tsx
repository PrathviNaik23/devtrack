import {
  Activity,
  ArrowRightLeft,
  CircleDot,
  Flag,
  FolderPlus,
  Pencil,
  PlayCircle,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { cn } from '../../utils/format';

interface ActionStyle {
  icon: LucideIcon;
  className: string;
}

const STYLES: Record<string, ActionStyle> = {
  project_created: { icon: FolderPlus, className: 'border-electric/25 bg-electric/10 text-electric-400' },
  project_updated: { icon: Pencil, className: 'border-electric/25 bg-electric/10 text-electric-400' },
  project_deleted: { icon: Trash2, className: 'border-rose-400/25 bg-rose-400/10 text-rose-300' },
  issue_created: { icon: CircleDot, className: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300' },
  issue_updated: { icon: Pencil, className: 'border-slate-400/25 bg-slate-400/10 text-slate-300' },
  issue_deleted: { icon: Trash2, className: 'border-rose-400/25 bg-rose-400/10 text-rose-300' },
  status_changed: { icon: ArrowRightLeft, className: 'border-violet/25 bg-violet/10 text-violet-300' },
  task_assigned: { icon: UserCheck, className: 'border-amber-400/25 bg-amber-400/10 text-amber-300' },
  sprint_started: { icon: PlayCircle, className: 'border-electric/25 bg-electric/10 text-electric-400' },
  sprint_completed: { icon: Flag, className: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' },
  sprint_deleted: { icon: Trash2, className: 'border-rose-400/25 bg-rose-400/10 text-rose-300' },
  member_added: { icon: UserPlus, className: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300' },
  member_role_changed: { icon: ShieldCheck, className: 'border-violet/25 bg-violet/10 text-violet-300' },
  member_removed: { icon: UserMinus, className: 'border-rose-400/25 bg-rose-400/10 text-rose-300' },
};

export function ActivityIcon({ action, className }: { action: string; className?: string }) {
  const style = STYLES[action] ?? { icon: Activity, className: 'border-white/10 bg-white/[0.04] text-slate-400' };
  const Icon = style.icon;
  return (
    <span
      className={cn(
        'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
        style.className,
        className,
      )}
      aria-hidden="true"
    >
      <Icon className="h-4 w-4" />
    </span>
  );
}
