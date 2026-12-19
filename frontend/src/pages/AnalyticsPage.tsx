import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart3,
  CheckCircle2,
  Filter,
  Flag,
  RefreshCw,
  Timer,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { analyticsApi } from '../services/analytics';
import { projectsApi } from '../services/projects';
import { getErrorMessage } from '../services/api';
import type { AnalyticsOverview, Project } from '../types';
import {
  PRIORITY_ACCENT,
  STATUS_ACCENT,
  TYPE_ACCENT,
  cn,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button, buttonStyles } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { StatCard } from '../components/ui/StatCard';
import { ChartTooltip } from '../components/charts/ChartTooltip';

const AXIS_TICK = { fill: '#7C8BA8', fontSize: 11 };
const GRID_COLOR = 'rgba(255,255,255,0.06)';
const EMERALD = '#34D399';
const AMBER = '#F59E0B';
const ELECTRIC = '#4F8CFF';
const VIOLET = '#8B5CF6';

function ChartCard({
  title,
  caption,
  children,
  className,
  footer,
}: {
  title: string;
  caption: string;
  children: ReactNode;
  className?: string;
  footer?: ReactNode;
}) {
  return (
    <section className={cn('glass-card flex flex-col p-5 sm:p-6', className)}>
      <div className="mb-3">
        <h2 className="text-sm font-semibold text-white">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{caption}</p>
      </div>
      <div className="flex-1">{children}</div>
      {footer && <div className="mt-3 border-t border-white/[0.06] pt-3">{footer}</div>}
    </section>
  );
}

function AnalyticsSkeleton() {
  return (
    <>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="glass-card p-5">
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-3 h-8 w-20" />
            <Skeleton className="mt-3 h-3 w-32" />
          </div>
        ))}
      </div>
      <div className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-5">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="glass-card p-6">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="mt-2 h-3 w-56" />
            <Skeleton className="mt-6 h-[250px] w-full rounded-xl" />
          </div>
        ))}
      </div>
    </>
  );
}

export function AnalyticsPage() {
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [projects, setProjects] = useState<Project[]>([]);
  const [projectId, setProjectId] = useState('');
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
    let cancelled = false;
    setLoading(true);
    setError('');
    analyticsApi
      .overview(projectId || undefined)
      .then((result) => {
        if (!cancelled) setOverview(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load analytics.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  const completedPendingData = useMemo(() => {
    if (!overview) return [];
    return [
      { name: 'Completed', value: overview.completed_vs_pending.completed, fill: EMERALD },
      { name: 'Pending', value: overview.completed_vs_pending.pending, fill: AMBER },
    ];
  }, [overview]);

  const workloadData = useMemo(
    () =>
      (overview?.developer_workload ?? []).map((member) => ({
        name: member.name,
        open: member.open,
        done: member.done,
      })),
    [overview],
  );

  const header = (
    <PageHeader
      eyebrow="Insights"
      title="Analytics"
      description="Understand delivery health, work mix and team workload. Every chart is aggregated from live workspace records."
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
  );

  const filterBar = (
    <div className="glass-card mb-5 flex flex-col gap-3 p-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-2.5">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-electric/25 bg-electric/10 text-electric-300">
          <Filter className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
        <label htmlFor="analytics-project" className="text-xs font-medium text-slate-300">
          Scope
        </label>
        <select
          id="analytics-project"
          value={projectId}
          onChange={(event) => setProjectId(event.target.value)}
          className="field-input w-full py-2 text-xs sm:w-64"
        >
          <option value="">Entire workspace</option>
          {projects.map((project) => (
            <option key={project.id} value={project.id}>
              {project.key} · {project.name}
            </option>
          ))}
        </select>
      </div>
      <p className="text-[11px] text-slate-500">
        {projectId ? 'Showing metrics for one project.' : 'Showing metrics across every project.'}
      </p>
    </div>
  );

  if (loading && !overview) {
    return (
      <div className="animate-fade-in">
        {header}
        {filterBar}
        <AnalyticsSkeleton />
      </div>
    );
  }

  if (error && !overview) {
    return (
      <div className="animate-fade-in">
        {header}
        {filterBar}
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      </div>
    );
  }

  if (!overview) return null;

  const {
    summary,
    task_distribution,
    project_progress,
    priority_distribution,
    completed_vs_pending,
    type_distribution,
    sprint_completion_rate,
    developer_workload,
  } = overview;
  const total = completed_vs_pending.completed + completed_vs_pending.pending;
  const completionPct = total > 0 ? Math.round((completed_vs_pending.completed / total) * 100) : 0;
  const hasAnyData = summary.total_tasks > 0 || summary.total_projects > 0;
  const workloadHeight = Math.max(280, developer_workload.length * 38 + 40);

  return (
    <div className="animate-fade-in">
      {header}
      {filterBar}

      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
          <span>{error}</span>
          <button type="button" className="text-xs font-medium underline underline-offset-4" onClick={() => setReloadKey((value) => value + 1)}>
            Retry
          </button>
        </div>
      )}

      {!hasAnyData ? (
        <EmptyState
          icon={BarChart3}
          title={projectId ? 'This project has no data yet' : 'Analytics will appear as work is tracked'}
          description="Create a project and add issues, then move them through the workflow. These charts update automatically from your records."
          action={
            <Link to="/projects" className={buttonStyles('primary', 'md')}>
              Go to projects
            </Link>
          }
        />
      ) : (
        <div className={cn('transition', loading && 'opacity-60')}>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard
              label="Completed vs pending"
              value={`${completed_vs_pending.completed} / ${completed_vs_pending.pending}`}
              hint={`${completionPct}% of ${total} tracked tasks are done`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              label="Sprint completion rate"
              value={`${sprint_completion_rate.rate}%`}
              hint={`${sprint_completion_rate.completed_sprints} of ${sprint_completion_rate.total_sprints} sprints completed`}
              icon={Flag}
              tone="blue"
            />
            <StatCard
              label="Team productivity"
              value={`${summary.team_productivity}%`}
              hint="Completed tasks divided by total tasks"
              icon={TrendingUp}
              tone="violet"
            />
            <StatCard
              label="Active sprints"
              value={summary.active_sprints}
              hint={`${summary.team_members} team members · ${summary.open_issues} open issues`}
              icon={Timer}
              tone="cyan"
            />
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-2 lg:gap-5">
            <ChartCard title="Completed vs pending tasks" caption="Share of all issues that are Done compared with everything still open">
              <div className="relative mx-auto h-[220px] w-full max-w-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={completedPendingData}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={64}
                      outerRadius={90}
                      paddingAngle={3}
                      cornerRadius={6}
                      stroke="none"
                    >
                      {completedPendingData.map((entry) => (
                        <Cell key={entry.name} fill={entry.fill} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tracking-tight text-white">{completionPct}%</span>
                  <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Completed</span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <div className="flex items-center justify-between rounded-xl border border-emerald-400/15 bg-emerald-400/[0.06] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: EMERALD }} aria-hidden="true" />
                    Completed
                  </span>
                  <span className="text-sm font-semibold text-emerald-300">{completed_vs_pending.completed}</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-amber-400/15 bg-amber-400/[0.06] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 text-xs text-slate-300">
                    <span className="h-2 w-2 rounded-full" style={{ backgroundColor: AMBER }} aria-hidden="true" />
                    Pending
                  </span>
                  <span className="text-sm font-semibold text-amber-300">{completed_vs_pending.pending}</span>
                </div>
              </div>
            </ChartCard>

            <ChartCard title="Issues by priority" caption="How work is distributed across urgency levels">
              <div className="h-[272px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priority_distribution} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke={GRID_COLOR} vertical={false} />
                    <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                    <Bar dataKey="value" name="Issues" radius={[8, 8, 0, 0]} barSize={44}>
                      {priority_distribution.map((entry) => (
                        <Cell key={entry.priority} fill={PRIORITY_ACCENT[entry.priority]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-2">
                {task_distribution.map((item) => (
                  <span key={item.status} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: STATUS_ACCENT[item.status] }} aria-hidden="true" />
                    {item.name}: <span className="font-semibold text-slate-200">{item.value}</span>
                  </span>
                ))}
              </div>
            </ChartCard>

            <ChartCard title="Bug vs feature distribution" caption="The mix of bugs, features, improvements and technical debt">
              <div className="grid items-center gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
                <div className="relative mx-auto h-[220px] w-full max-w-[260px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={type_distribution}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={60}
                        outerRadius={88}
                        paddingAngle={3}
                        cornerRadius={6}
                        stroke="none"
                      >
                        {type_distribution.map((entry) => (
                          <Cell key={entry.type} fill={TYPE_ACCENT[entry.type]} />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-3xl font-semibold tracking-tight text-white">{summary.total_tasks}</span>
                    <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Issues</span>
                  </div>
                </div>
                <ul className="space-y-2.5">
                  {type_distribution.map((item) => (
                    <li key={item.type} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3.5 py-2.5">
                      <span className="flex items-center gap-2.5 text-xs text-slate-300">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: TYPE_ACCENT[item.type] }} aria-hidden="true" />
                        {item.name}
                      </span>
                      <span className="text-sm font-semibold text-white">{item.value}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </ChartCard>

            <ChartCard title="Sprint completion rate" caption="Completed sprints divided by all sprints in scope">
              <div className="flex flex-col items-center gap-2 sm:flex-row sm:gap-6">
                <div className="relative h-[220px] w-full max-w-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadialBarChart
                      cx="50%"
                      cy="50%"
                      innerRadius="72%"
                      outerRadius="100%"
                      barSize={16}
                      data={[{ name: 'Sprint completion', value: sprint_completion_rate.rate, fill: ELECTRIC }]}
                      startAngle={90}
                      endAngle={-270}
                    >
                      <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                      <RadialBar background={{ fill: 'rgba(255,255,255,0.06)' }} dataKey="value" cornerRadius={10} />
                      <Tooltip content={<ChartTooltip suffix="%" />} />
                    </RadialBarChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-4xl font-semibold tracking-tight text-white">{sprint_completion_rate.rate}%</span>
                    <span className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Sprint rate</span>
                  </div>
                </div>
                <div className="w-full flex-1 space-y-3">
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Completed sprints</p>
                    <p className="mt-1 text-2xl font-semibold text-emerald-300">{sprint_completion_rate.completed_sprints}</p>
                  </div>
                  <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] px-4 py-3">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-500">Total sprints</p>
                    <p className="mt-1 text-2xl font-semibold text-white">{sprint_completion_rate.total_sprints}</p>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-500">
                    A sprint counts as complete when a project manager or admin completes it. Completed sprints are stored with their final issue results.
                  </p>
                </div>
              </div>
            </ChartCard>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-5 lg:gap-5">
            <ChartCard
              title="Developer workload"
              caption="Open and completed issues assigned to each team member"
              className="lg:col-span-3"
              footer={
                <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400">
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: ELECTRIC }} aria-hidden="true" />
                    Open work
                  </span>
                  <span className="flex items-center gap-2">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: EMERALD }} aria-hidden="true" />
                    Completed
                  </span>
                  <span className="text-slate-500">Unassigned issues are not shown.</span>
                </div>
              }
            >
              {developer_workload.length === 0 ? (
                <p className="py-16 text-center text-sm text-slate-500">No team members yet.</p>
              ) : (
                <div style={{ height: workloadHeight }} className="w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={workloadData}
                      layout="vertical"
                      margin={{ top: 4, right: 16, bottom: 0, left: 8 }}
                      barCategoryGap="26%"
                    >
                      <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={124}
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value: string) => (value.length > 16 ? `${value.slice(0, 15)}…` : value)}
                      />
                      <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="open" name="Open" stackId="workload" fill={ELECTRIC} barSize={16} />
                      <Bar dataKey="done" name="Completed" stackId="workload" fill={EMERALD} barSize={16} radius={[0, 6, 6, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>

            <ChartCard
              title="Project progress"
              caption="Percentage of issues completed in each project"
              className="lg:col-span-2"
              footer={
                project_progress.length > 0 ? (
                  <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-slate-400">
                    {project_progress.map((project) => (
                      <span key={project.id}>
                        <span className="font-mono text-slate-300">{project.key}</span>{' '}
                        <span className="font-semibold text-slate-200">{project.done}</span>/{project.total} done
                      </span>
                    ))}
                  </div>
                ) : undefined
              }
            >
              {project_progress.length === 0 ? (
                <p className="py-16 text-center text-sm text-slate-500">No projects in this scope.</p>
              ) : (
                <div style={{ height: Math.max(280, project_progress.length * 62 + 60) }} className="w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={project_progress}
                      layout="vertical"
                      margin={{ top: 8, right: 44, bottom: 0, left: 4 }}
                      barCategoryGap="30%"
                    >
                      <defs>
                        <linearGradient id="analyticsProjectBar" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor={VIOLET} />
                          <stop offset="100%" stopColor={ELECTRIC} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="key"
                        width={44}
                        tick={{ ...AXIS_TICK, fontFamily: 'ui-monospace, monospace' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar
                        dataKey="progress"
                        name="Progress"
                        fill="url(#analyticsProjectBar)"
                        background={{ fill: 'rgba(255,255,255,0.05)', radius: 8 }}
                        radius={[0, 8, 8, 0]}
                        barSize={22}
                      >
                        <LabelList
                          dataKey="progress"
                          position="right"
                          formatter={(value: unknown) => `${Number(value)}%`}
                          style={{ fill: '#CBD5E1', fontSize: 11, fontWeight: 600 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </ChartCard>
          </div>
        </div>
      )}
    </div>
  );
}
