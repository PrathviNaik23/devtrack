import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, CalendarRange, Flag, Plus, Timer, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { sprintsApi } from '../services/sprints';
import { projectsApi } from '../services/projects';
import { getErrorMessage } from '../services/api';
import type { Page, Project, Sprint, SprintStatus } from '../types';
import {
  SPRINT_STATUSES,
  SPRINT_STATUS_LABELS,
  formatDateOnly,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Pagination } from '../components/ui/Pagination';
import { ProgressBar } from '../components/ui/ProgressBar';
import { SprintStatusBadge } from '../components/ui/Badge';
import { SprintFormModal } from '../components/sprints/SprintFormModal';

function SprintCard({ sprint }: { sprint: Sprint }) {
  return (
    <Link
      to={`/sprints/${sprint.id}`}
      className="glass-card glass-card-hover group flex flex-col p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/10 text-violet-300">
            <Timer className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="rounded-md border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] font-medium text-slate-300">
            {sprint.project.key}
          </span>
          <span className="truncate text-xs text-slate-400">{sprint.project.name}</span>
        </div>
        <SprintStatusBadge status={sprint.status} />
      </div>

      <h2 className="mt-4 line-clamp-1 text-base font-semibold tracking-tight text-white transition group-hover:text-electric-300">
        {sprint.name}
      </h2>
      <p className="mt-1.5 line-clamp-2 min-h-[40px] text-sm leading-relaxed text-slate-400">
        {sprint.goal || 'No sprint goal has been set.'}
      </p>

      <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
        <CalendarRange className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
        <span className="font-medium text-slate-300">{formatDateOnly(sprint.start_date)}</span>
        <span className="text-slate-600">→</span>
        <span className="font-medium text-slate-300">{formatDateOnly(sprint.end_date)}</span>
      </div>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-slate-400">Sprint progress</span>
          <span className="font-semibold text-slate-100">{sprint.progress}%</span>
        </div>
        <ProgressBar
          value={sprint.progress}
          tone={sprint.status === 'completed' ? 'emerald' : 'gradient'}
          label={`${sprint.name} progress`}
        />
      </div>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">Issues</p>
          <p className="mt-1 text-base font-semibold text-white">{sprint.total_issues}</p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">Done</p>
          <p className="mt-1 text-base font-semibold text-emerald-300">{sprint.completed_issues}</p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-slate-500">Remaining</p>
          <p className="mt-1 text-base font-semibold text-amber-300">{sprint.remaining_issues}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3.5 text-xs font-medium text-electric-400">
        <span>Open sprint</span>
        <ArrowUpRight className="h-4 w-4 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
      </div>
    </Link>
  );
}

export function SprintsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'project_manager';

  const [data, setData] = useState<Page<Sprint> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
  const [status, setStatus] = useState<SprintStatus | ''>('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    projectsApi
      .list({ page_size: 100 })
      .then((result) => {
        if (!cancelled) setProjects(result.items);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [projectId, status]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    sprintsApi
      .list({ page, page_size: 9, project_id: projectId || undefined, status: status || undefined })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load sprints.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, projectId, status, reloadKey]);

  const hasFilters = Boolean(projectId || status);

  const clearFilters = () => {
    setProjectId('');
    setStatus('');
  };

  const handleSaved = () => {
    setReloadKey((value) => value + 1);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Planning"
        title="Sprints"
        description="Timeboxed delivery cycles with clear goals. Track completed versus remaining work and keep the team focused."
        actions={
          canManage ? (
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              New sprint
            </Button>
          ) : undefined
        }
      />

      <div className="glass-card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="flex flex-1 items-center gap-2 text-xs text-slate-500">
          <Flag className="h-4 w-4 text-electric-400" aria-hidden="true" />
          {data ? (
            <span>
              <span className="font-medium text-slate-200">{data.total}</span> {data.total === 1 ? 'sprint' : 'sprints'} found
              {data.items.some((sprint) => sprint.status === 'active') ? ' · an active sprint is in progress' : ''}
            </span>
          ) : (
            'Loading sprints…'
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            aria-label="Filter sprints by project"
            className="field-input w-full py-2 text-xs sm:w-48"
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.key} · {project.name}
              </option>
            ))}
          </select>
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as SprintStatus | '')}
            aria-label="Filter sprints by status"
            className="field-input w-full py-2 text-xs sm:w-36"
          >
            <option value="">All statuses</option>
            {SPRINT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {SPRINT_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} leftIcon={<X className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>
      </div>

      {error && !data ? (
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : loading && !data ? (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="glass-card space-y-4 p-5">
              <div className="flex justify-between">
                <Skeleton className="h-9 w-36" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-2 w-full" />
              <div className="grid grid-cols-3 gap-2">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            </div>
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={Timer}
          title={hasFilters ? 'No sprints match these filters' : 'No sprints planned yet'}
          description={
            hasFilters
              ? 'Try another project or status, or clear the filters.'
              : canManage
                ? 'Create a sprint, add issues from the backlog, then start it when the team is ready.'
                : 'An admin or project manager can create sprints for the team.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : canManage ? (
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
                New sprint
              </Button>
            ) : undefined
          }
        />
      ) : data ? (
        <>
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}
          <div className={loading ? 'grid gap-4 opacity-60 transition md:grid-cols-2 2xl:grid-cols-3' : 'grid gap-4 transition md:grid-cols-2 2xl:grid-cols-3'}>
            {data.items.map((sprint) => (
              <SprintCard key={sprint.id} sprint={sprint} />
            ))}
          </div>
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            pageSize={data.page_size}
            onPageChange={setPage}
            itemLabel="sprints"
            className="mt-6"
          />
        </>
      ) : null}

      {!canManage && (
        <p className="mt-6 text-xs text-slate-500">
          Only admins and project managers can create, start or complete sprints. Everyone can view sprint progress.
        </p>
      )}

      <SprintFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        defaultProjectId={projectId || undefined}
        onSaved={handleSaved}
      />
    </div>
  );
}
