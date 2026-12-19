import { cn } from '../../utils/format';

type ProgressTone = 'gradient' | 'emerald' | 'blue' | 'violet' | 'amber';

const TONES: Record<ProgressTone, string> = {
  gradient: 'bg-gradient-to-r from-electric-500 to-violet-500',
  emerald: 'bg-gradient-to-r from-emerald-500 to-teal-400',
  blue: 'bg-gradient-to-r from-electric-500 to-cyan-400',
  violet: 'bg-gradient-to-r from-violet-500 to-fuchsia-400',
  amber: 'bg-gradient-to-r from-amber-500 to-orange-400',
};

export function ProgressBar({
  value,
  tone = 'gradient',
  size = 'md',
  className,
  label,
}: {
  value: number;
  tone?: ProgressTone;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}) {
  const clamped = Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
  const heights = { sm: 'h-1.5', md: 'h-2', lg: 'h-2.5' };
  return (
    <div
      className={cn('w-full overflow-hidden rounded-full bg-white/[0.07]', heights[size], className)}
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'Progress'}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-700 ease-out', TONES[tone])}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}
