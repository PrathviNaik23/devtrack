import { Link } from 'react-router-dom';
import { ArrowLeft, Compass, LayoutDashboard } from 'lucide-react';
import { buttonStyles } from '../components/ui/Button';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[62vh] animate-fade-in flex-col items-center justify-center text-center">
      <div className="glass-card relative w-full max-w-xl overflow-hidden px-6 py-12 sm:px-10">
        <div className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-electric/20 blur-3xl" aria-hidden="true" />
        <div className="pointer-events-none absolute -bottom-16 -right-16 h-48 w-48 rounded-full bg-violet/20 blur-3xl" aria-hidden="true" />
        <div className="relative">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04]">
            <Compass className="h-6 w-6 text-electric-400" aria-hidden="true" />
          </div>
          <p className="mt-6 text-[11px] font-semibold uppercase tracking-[0.2em] text-electric-400">Error 404</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white">This page is not on the board</h1>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-slate-400">
            The page you were looking for does not exist, was moved, or belongs to a record that is no longer available.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2">
            <Link to="/dashboard" className={buttonStyles('primary', 'md')}>
              <LayoutDashboard className="h-4 w-4" aria-hidden="true" />
              Go to dashboard
            </Link>
            <Link to="/issues" className={buttonStyles('secondary', 'md')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Browse issues
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
