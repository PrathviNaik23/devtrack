import type { LucideIcon } from 'lucide-react';
import { cn } from '../../utils/format';

type StatTone = 'blue' | 'violet' | 'emerald' | 'amber' | 'rose' | 'cyan';

const TONES: Record<StatTone, { icon: string; glow: string }> = {
  blue: { icon: 'border-electric/25 bg-electric/10 text-electric-400', glow: 'from-electric/20' },
  violet: { icon: 'border-violet/25 bg-violet/10 text-violet-300', glow: 'from-violet/20' },
  emerald: { icon: 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300', glow: 'from-emerald-400/20' },
  amber: { icon: 'border-amber-400/25 bg-amber-400/10 text-amber-300', glow: 'from-amber-400/20' },
  rose: { icon: 'border-rose-400/25 bg-rose-400/10 text-rose-300', glow: 'from-rose-400/20' },
  cyan: { icon: 'border-cyan-400/25 bg-cyan-400/10 text-cyan-300', glow: 'from-cyan-400/20' },
};

interface StatCardProps {
  label: string;
  value: string | number;
  hint?: string;
  icon: LucideIcon;
  tone?: StatTone;
  className?: string;
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'blue', className }: StatCardProps) {
  const style = TONES[tone];
  return (
    <div className={cn('glass-card group relative overflow-hidden p-5 transition duration-200 hover:-translate-y-0.5 hover:border-white/15', className)}>
      <div
        className={cn(
          'pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-gradient-to-br to-transparent opacity-60 blur-2xl transition group-hover:opacity-100',
          style.glow,
        )}
        aria-hidden="true"
      />
      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-[0.1em] text-slate-400">{label}</p>
          <p className="mt-2.5 text-[28px] font-semibold leading-none tracking-tight text-white">{value}</p>
        </div>
        <div className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border', style.icon)}>
          <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
        </div>
      </div>
      {hint && <p className="relative mt-3 text-xs leading-relaxed text-slate-400">{hint}</p>}
    </div>
  );
}
