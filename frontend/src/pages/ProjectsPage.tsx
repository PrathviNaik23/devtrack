import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowUpRight,
  CalendarDays,
  FolderKanban,
  Plus,
  Search,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useDebounce } from '../hooks/useDebounce';
import { projectsApi } from '../services/projects';
import { getErrorMessage } from '../services/api';
import type { Page, Project, ProjectStatus } from '../types';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  formatDate,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Pagination } from '../components/ui/Pagination';
import { ProgressBar } from '../components/ui/ProgressBar';
import { AvatarGroup } from '../components/ui/Avatar';
import { ProjectStatusBadge } from '../components/ui/Badge';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';

function ProjectCard({ project }: { project: Project }) {
  return (
    <Link
      to={`/projects/${project.id}`}
      className="glass-card glass-card-hover group flex flex-col p-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60"
    >
      <div className="flex items-start justify-between gap-3">
        <span className="inline-flex h-10 min-w-[52px] items-center justify-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 px-2.5 font-mono text-xs font-bold tracking-wider text-white shadow-glow">
          {project.key}
        </span>
        <ProjectStatusBadge status={project.status} />
      </div>

      <h2 className="mt-4 line-clamp-1 text-base font-semibold tracking-tight text-white transition group-hover:text-electric-300">
        {project.name}
      </h2>
      <p className="mt-1.5 line-clamp-2 min-h-[40px] text-sm leading-relaxed text-slate-400">
        {project.description || 'No description has been added yet.'}
      </p>

      <div className="mt-5">
        <div className="mb-2 flex items-center justify-between text-xs">
          <span className="text-slate-400">Progress</span>
          <span className="font-semibold text-slate-100">{project.progress}%</span>
        </div>
        <ProgressBar value={project.progress} label={`${project.name} progress`} />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Issues done</p>
          <p className="mt-1 text-sm font-semibold text-slate-100">
            {project.completed_issues}
            <span className="font-normal text-slate-500"> / {project.total_issues}</span>
          </p>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
          <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Open work</p>
          <p className="mt-1 text-sm font-semibold text-slate-100">{project.open_issues}</p>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/[0.06] pt-4">
        <div className="flex min-w-0 items-center gap-2">
          <AvatarGroup users={project.members} max={3} size="xs" />
          <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
            <Users className="h-3 w-3" aria-hidden="true" />
            {project.members.length}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px] text-slate-500">
          <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="truncate">{project.end_date ? formatDate(project.end_date, false) : 'No end date'}</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-600 transition group-hover:text-electric-400" aria-hidden="true" />
        </div>
      </div>
    </Link>
  );
}

export function ProjectsPage() {
  const { user } = useAuth();
  const canManage = user?.role === 'admin' || user?.role === 'project_manager';

  const [data, setData] = useState<Page<Project> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 350);
  const [status, setStatus] = useState<ProjectStatus | ''>('');
  const [page, setPage] = useState(1);
  const [modalOpen, setModalOpen] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, status]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    projectsApi
      .list({ page, page_size: 9, status: status || undefined, search: debouncedSearch.trim() || undefined })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load projects.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, status, debouncedSearch, reloadKey]);

  const hasFilters = Boolean(searchInput.trim() || status);

  const clearFilters = () => {
    setSearchInput('');
    setStatus('');
    setPage(1);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Portfolio"
        title="Projects"
        description="Plan, staff and track every engineering initiative. Open a project to see progress, team and issues."
        actions={
          canManage ? (
            <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
              New project
            </Button>
          ) : undefined
        }
      />

      <div className="glass-card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
          <input
            type="search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search by project name, key or description…"
            aria-label="Search projects"
            className="field-input pl-10"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={status}
            onChange={(event) => setStatus(event.target.value as ProjectStatus | '')}
            aria-label="Filter projects by status"
            className="field-input sm:w-44"
          >
            <option value="">All statuses</option>
            {PROJECT_STATUSES.map((value) => (
              <option key={value} value={value}>
                {PROJECT_STATUS_LABELS[value]}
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
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="glass-card space-y-4 p-5">
              <div className="flex justify-between">
                <Skeleton className="h-10 w-14" />
                <Skeleton className="h-5 w-20 rounded-full" />
              </div>
              <Skeleton className="h-5 w-2/3" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-4/5" />
              <Skeleton className="h-2 w-full" />
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton className="h-14" />
                <Skeleton className="h-14" />
              </div>
            </div>
          ))}
        </div>
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title={hasFilters ? 'No projects match these filters' : 'No projects yet'}
          description={
            hasFilters
              ? 'Try a different search term or status, or clear the filters to see every project.'
              : canManage
                ? 'Create your first project to start tracking issues, sprints and progress.'
                : 'An admin or project manager can create the first project for this workspace.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
              </Button>
            ) : canManage ? (
              <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => setModalOpen(true)}>
                New project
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
            {data.items.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            pageSize={data.page_size}
            onPageChange={setPage}
            itemLabel="projects"
            className="mt-6"
          />
        </>
      ) : null}

      {!canManage && (
        <p className="mt-6 flex items-center gap-2 text-xs text-slate-500">
          <FolderKanban className="h-3.5 w-3.5" aria-hidden="true" />
          Only admins and project managers can create or edit projects. You can still view every project and work on issues.
        </p>
      )}

      <ProjectFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        onSaved={() => setReloadKey((value) => value + 1)}
      />

    </div>
  );
}
