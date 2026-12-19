import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { cn } from '../../utils/format';

interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: ReactNode;
  backTo?: { to: string; label: string };
  className?: string;
}

export function PageHeader({ title, description, eyebrow, actions, backTo, className }: PageHeaderProps) {
  return (
    <div className={cn('mb-6 flex flex-col gap-4 sm:mb-7 lg:flex-row lg:items-end lg:justify-between', className)}>
      <div className="min-w-0">
        {backTo && (
          <Link
            to={backTo.to}
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 transition hover:text-electric-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {backTo.label}
          </Link>
        )}
        {eyebrow && (
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-electric-400">{eyebrow}</p>
        )}
        <h1 className="text-2xl font-semibold tracking-tight text-white sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-400">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
