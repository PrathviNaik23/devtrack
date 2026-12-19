import type { ReactNode } from 'react';
import { AlertTriangle, Loader2, RefreshCw, type LucideIcon } from 'lucide-react';
import { cn } from '../../utils/format';
import { Button } from './Button';

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn('h-5 w-5 animate-spin text-electric-400', className)} aria-hidden="true" />;
}

export function LoadingState({ label = 'Loading…', className }: { label?: string; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center justify-center gap-3 py-20 text-center', className)} role="status">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-electric/20 bg-electric/10">
        <Spinner />
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}

export function ErrorState({
  title = 'Could not load this view',
  message,
  onRetry,
  className,
}: {
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  return (
    <div className={cn('glass-card flex flex-col items-center justify-center gap-3 px-6 py-16 text-center', className)} role="alert">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-rose-400/25 bg-rose-400/10">
        <AlertTriangle className="h-5 w-5 text-rose-300" aria-hidden="true" />
      </div>
      <div>
        <h3 className="text-base font-semibold text-slate-100">{title}</h3>
        {message && <p className="mx-auto mt-1.5 max-w-md text-sm leading-relaxed text-slate-400">{message}</p>}
      </div>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} leftIcon={<RefreshCw className="h-3.5 w-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.02] px-6 py-14 text-center', className)}>
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
        <Icon className="h-5 w-5 text-slate-400" aria-hidden="true" />
      </div>
      <h3 className="mt-4 text-base font-semibold text-slate-100">{title}</h3>
      {description && <p className="mx-auto mt-1.5 max-w-sm text-sm leading-relaxed text-slate-400">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}
