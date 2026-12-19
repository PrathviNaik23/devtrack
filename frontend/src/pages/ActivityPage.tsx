import { useEffect, useMemo, useState } from 'react';
import { History, RefreshCw, X } from 'lucide-react';
import { activitiesApi } from '../services/activities';
import { projectsApi } from '../services/projects';
import { getErrorMessage } from '../services/api';
import type { Activity, Page, Project } from '../types';
import { formatDateTime, formatRelativeTime, parseApiDate } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { Pagination } from '../components/ui/Pagination';
import { ActivityIcon } from '../components/ui/ActivityIcon';

const PAGE_SIZE = 15;

const ACTION_FILTERS = [
  { value: '', label: 'All activity' },
  { value: 'issue_created', label: 'Issue created' },
  { value: 'issue_updated', label: 'Issue updated' },
  { value: 'status_changed', label: 'Status changed' },
  { value: 'task_assigned', label: 'Task assigned' },
  { value: 'project_created', label: 'Project created' },
  { value: 'sprint_completed', label: 'Sprint completed' },
  { value: 'sprint_started', label: 'Sprint started' },
];

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

function dayLabel(date: Date): string {
  const today = startOfDay(new Date());
  const target = startOfDay(date);
  const diffDays = Math.round((today - target) / 86400000);
  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric', year: 'numeric' });
}

export function ActivityPage() {
  const [data, setData] = useState<Page<Activity> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);
  const [reloadKey, setReloadKey] = useState(0);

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
  }, [projectId, action]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    activitiesApi
      .list({
        page,
        page_size: PAGE_SIZE,
        project_id: projectId || undefined,
        action: action || undefined,
      })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load the activity timeline.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, projectId, action, reloadKey]);

  const groups = useMemo(() => {
    if (!data) return [];
    const grouped = new Map<number, { label: string; items: Activity[] }>();
    data.items.forEach((activity) => {
      const date = parseApiDate(activity.created_at) ?? new Date();
      const key = startOfDay(date);
      if (!grouped.has(key)) grouped.set(key, { label: dayLabel(date), items: [] });
      grouped.get(key)?.items.push(activity);
    });
    return Array.from(grouped.entries()).map(([key, value]) => ({ key, ...value }));
  }, [data]);

  const hasFilters = Boolean(projectId || action);
  const clearFilters = () => {
    setProjectId('');
    setAction('');
    setPage(1);
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Audit trail"
        title="Activity"
        description="A chronological record of projects, issues, assignments and sprints across the workspace. Newest events appear first."
        actions={
          <Button
            variant="secondary"
            leftIcon={<RefreshCw className={loading ? 'h-4 w-4 animate-spin' : 'h-4 w-4'} />}
            onClick={() => setReloadKey((value) => value + 1)}
            disabled={loading}
          >
            Refresh
          </Button>
        }
      />

      <div className="glass-card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
          <select
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            aria-label="Filter activity by project"
            className="field-input py-2 text-xs sm:w-52"
          >
            <option value="">All projects</option>
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.key} · {project.name}
              </option>
            ))}
          </select>
          <select
            value={action}
            onChange={(event) => setAction(event.target.value)}
            aria-label="Filter activity by event type"
            className="field-input py-2 text-xs sm:w-48"
          >
            {ACTION_FILTERS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} leftIcon={<X className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>
        <p className="text-xs text-slate-500">
          {data && !error ? (
            <>
              <span className="font-medium text-slate-200">{data.total}</span> {data.total === 1 ? 'event' : 'events'}
              {hasFilters ? ' match your filters' : ' recorded'}
            </>
          ) : (
            'Loading timeline…'
          )}
        </p>
      </div>

      {error && !data ? (
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : loading && !data ? (
        <LoadingState label="Loading the activity timeline…" />
      ) : data && data.items.length === 0 ? (
        <EmptyState
          icon={History}
          title={hasFilters ? 'No activity matches these filters' : 'No activity yet'}
          description={
            hasFilters
              ? 'Try a different project or event type, or clear the filters to see the complete timeline.'
              : 'Create a project or issue and the first events will appear here automatically.'
          }
          action={
            hasFilters ? (
              <Button variant="secondary" onClick={clearFilters}>
                Clear filters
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
          <div className={loading ? 'glass-card p-4 opacity-60 transition sm:p-6' : 'glass-card p-4 transition sm:p-6'}>
            <div className="space-y-7">
              {groups.map((group) => (
                <section key={group.key} aria-label={group.label}>
                  <div className="mb-2 flex items-center gap-3">
                    <h2 className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">{group.label}</h2>
                    <span className="h-px flex-1 bg-white/[0.06]" aria-hidden="true" />
                    <span className="text-[11px] text-slate-600">
                      {group.items.length} {group.items.length === 1 ? 'event' : 'events'}
                    </span>
                  </div>
                  <ol className="space-y-1">
                    {group.items.map((activity) => (
                      <li
                        key={activity.id}
                        className="flex items-start gap-3.5 rounded-xl px-2 py-3 transition hover:bg-white/[0.025] sm:px-3"
                      >
                        <ActivityIcon action={activity.action} />
                        <div className="min-w-0 flex-1">
                          <p className="text-sm leading-relaxed text-slate-300">
                            <span className="font-medium text-slate-100">{activity.actor?.full_name ?? 'System'}</span>{' '}
                            {activity.message}
                          </p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-slate-500">
                            <time dateTime={activity.created_at} title={formatDateTime(activity.created_at)} className="font-medium text-slate-400">
                              {formatRelativeTime(activity.created_at)}
                            </time>
                            <span className="h-1 w-1 rounded-full bg-slate-700" aria-hidden="true" />
                            <span>{formatDateTime(activity.created_at)}</span>
                            {activity.project && (
                              <>
                                <span className="h-1 w-1 rounded-full bg-slate-700" aria-hidden="true" />
                                <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                                  {activity.project.key}
                                </span>
                              </>
                            )}
                            {activity.issue_key && (
                              <span className="rounded-md border border-electric/20 bg-electric/10 px-1.5 py-0.5 font-mono text-[10px] text-electric-300">
                                {activity.issue_key}
                              </span>
                            )}
                          </div>
                        </div>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </div>
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            pageSize={data.page_size}
            onPageChange={setPage}
            itemLabel="events"
            className="mt-5"
          />
        </>
      ) : null}
    </div>
  );
}
