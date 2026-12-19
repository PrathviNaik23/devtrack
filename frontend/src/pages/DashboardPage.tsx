import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  ListChecks,
  Plus,
  Rocket,
  Timer,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { analyticsApi } from '../services/analytics';
import { getErrorMessage } from '../services/api';
import type { AnalyticsOverview } from '../types';
import {
  PRIORITY_ACCENT,
  STATUS_ACCENT,
  cn,
  formatDateTime,
  formatRelativeTime,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { StatCard } from '../components/ui/StatCard';
import { buttonStyles } from '../components/ui/Button';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { ActivityIcon } from '../components/ui/ActivityIcon';
import { ChartTooltip } from '../components/charts/ChartTooltip';

const AXIS_TICK = { fill: '#7C8BA8', fontSize: 11 };
const GRID_COLOR = 'rgba(255,255,255,0.06)';

function greetingForNow(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

export function DashboardPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setOverview(await analyticsApi.overview());
    } catch (err) {
      setError(getErrorMessage(err, 'Could not load dashboard metrics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const firstName = user?.full_name.split(' ')[0] ?? 'there';

  const header = (
    <PageHeader
      eyebrow={`${user?.organization.name ?? 'Workspace'} · Live overview`}
      title={`${greetingForNow()}, ${firstName}`}
      description="Here is what is happening across your engineering workspace today. Every number is calculated from live records."
      actions={
        <>
          <Link to="/board" className={buttonStyles('secondary', 'md')}>
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Open board
          </Link>
          <Link to="/issues?new=1" className={buttonStyles('primary', 'md')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New issue
          </Link>
        </>
      }
    />
  );

  if (loading && !overview) {
    return (
      <>
        {header}
        <LoadingState label="Crunching workspace data…" />
      </>
    );
  }

  if (error && !overview) {
    return (
      <>
        {header}
        <ErrorState message={error} onRetry={() => void load()} />
      </>
    );
  }

  if (!overview) return null;

  const { summary, task_distribution, project_progress, priority_distribution, recent_activities, sprint_completion_rate } = overview;
  const totalTasks = summary.total_tasks;
  const totalProjectIssues = project_progress.reduce((sum, project) => sum + project.total, 0);
  const hasWork = summary.total_projects > 0 || summary.total_tasks > 0;
  const openShare = totalTasks > 0 ? Math.round((summary.open_issues / totalTasks) * 100) : 0;
  const completedShare = totalTasks > 0 ? Math.round((summary.completed_tasks / totalTasks) * 100) : 0;

  return (
    <div className="animate-fade-in">
      {header}

      {error && (
        <div role="alert" className="mb-5 flex items-center justify-between gap-3 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
            {error}
          </span>
          <button type="button" className="text-xs font-medium underline underline-offset-4" onClick={() => void load()}>
            Retry
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3 2xl:grid-cols-6">
        <StatCard label="Total projects" value={summary.total_projects} hint={`${summary.team_members} people in the workspace`} icon={FolderKanban} tone="blue" />
        <StatCard label="Total tasks" value={summary.total_tasks} hint="All issues across every project" icon={ListChecks} tone="violet" />
        <StatCard label="Open issues" value={summary.open_issues} hint={`${openShare}% of all tracked work`} icon={CircleDot} tone="amber" />
        <StatCard label="Completed tasks" value={summary.completed_tasks} hint={`${completedShare}% of all tracked work`} icon={CheckCircle2} tone="emerald" />
        <StatCard
          label="Active sprints"
          value={summary.active_sprints}
          hint={`${sprint_completion_rate.completed_sprints} of ${sprint_completion_rate.total_sprints} sprints completed`}
          icon={Timer}
          tone="cyan"
        />
        <StatCard
          label="Team productivity"
          value={`${summary.team_productivity}%`}
          hint="Completed tasks divided by total tasks"
          icon={TrendingUp}
          tone="violet"
        />
      </div>

      {!hasWork ? (
        <div className="mt-6">
          <EmptyState
            icon={Rocket}
            title="Your workspace is ready for its first project"
            description="Create a project, invite your team, and start tracking issues. Dashboard charts and analytics will fill in automatically as work moves forward."
            action={
              <div className="flex flex-wrap items-center justify-center gap-2">
                <Link to="/projects" className={buttonStyles('primary', 'md')}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Go to projects
                </Link>
                <Link to="/team" className={buttonStyles('secondary', 'md')}>
                  <Users className="h-4 w-4" aria-hidden="true" />
                  Manage team
                </Link>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-4 lg:grid-cols-3 lg:gap-5">
            <section className="glass-card p-5 sm:p-6">
              <div className="mb-1 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Task distribution</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Issues grouped by workflow state</p>
                </div>
                <Link to="/board" className="text-xs font-medium text-electric-400 transition hover:text-electric-300">
                  Board
                </Link>
              </div>
              <div className="relative mx-auto mt-2 h-[220px] w-full max-w-[260px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={task_distribution}
                      dataKey="value"
                      nameKey="name"
                      innerRadius={64}
                      outerRadius={90}
                      paddingAngle={3}
                      stroke="none"
                      cornerRadius={5}
                    >
                      {task_distribution.map((entry) => (
                        <Cell key={entry.status} fill={STATUS_ACCENT[entry.status]} />
                      ))}
                    </Pie>
                    <Tooltip content={<ChartTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-3xl font-semibold tracking-tight text-white">{totalTasks}</span>
                  <span className="mt-0.5 text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">Issues</span>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2.5">
                {task_distribution.map((item) => (
                  <div key={item.status} className="flex items-center justify-between gap-2 text-xs">
                    <span className="flex items-center gap-2 text-slate-400">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_ACCENT[item.status] }} aria-hidden="true" />
                      {item.name}
                    </span>
                    <span className="font-semibold text-slate-100">{item.value}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="glass-card p-5 sm:p-6 lg:col-span-2">
              <div className="mb-1 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Project progress</h2>
                  <p className="mt-0.5 text-xs text-slate-500">Percent of issues completed in each project</p>
                </div>
                <Link to="/projects" className="text-xs font-medium text-electric-400 transition hover:text-electric-300">
                  All projects
                </Link>
              </div>
              {project_progress.length === 0 ? (
                <div className="flex h-[260px] items-center justify-center text-sm text-slate-500">No projects yet.</div>
              ) : (
                <div className="mt-3 h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={project_progress}
                      layout="vertical"
                      margin={{ top: 4, right: 48, bottom: 0, left: 4 }}
                      barCategoryGap="28%"
                    >
                      <defs>
                        <linearGradient id="dashboardProjectBar" x1="0" y1="0" x2="1" y2="0">
                          <stop offset="0%" stopColor="#4F8CFF" />
                          <stop offset="100%" stopColor="#8B5CF6" />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke={GRID_COLOR} horizontal={false} />
                      <XAxis type="number" domain={[0, 100]} tickFormatter={(value) => `${value}%`} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={150}
                        tick={AXIS_TICK}
                        axisLine={false}
                        tickLine={false}
                        tickFormatter={(value: string) => (value.length > 14 ? `${value.slice(0, 13).trimEnd()}…` : value)}
                      />
                      <Tooltip content={<ChartTooltip suffix="%" />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                      <Bar dataKey="progress" name="Progress" fill="url(#dashboardProjectBar)" background={{ fill: 'rgba(255,255,255,0.05)', radius: 8 }} radius={[0, 8, 8, 0]} barSize={20}>
                        <LabelList
                          dataKey="progress"
                          position="right"
                          formatter={(value: number) => `${value}%`}
                          style={{ fill: '#CBD5E1', fontSize: 11, fontWeight: 600 }}
                        />
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
              <p className="mt-1 text-[11px] text-slate-500">
                {summary.completed_tasks} of {totalProjectIssues} issues completed across {project_progress.length}{' '}
                {project_progress.length === 1 ? 'project' : 'projects'}.
              </p>
            </section>
          </div>

          <div className="mt-5 grid gap-4 lg:grid-cols-3 lg:gap-5">
            <section className="glass-card p-5 sm:p-6">
              <div className="mb-1">
                <h2 className="text-sm font-semibold text-white">Priority distribution</h2>
                <p className="mt-0.5 text-xs text-slate-500">Where attention is needed most</p>
              </div>
              <div className="mt-4 h-[230px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={priority_distribution} margin={{ top: 8, right: 4, bottom: 0, left: -20 }}>
                    <CartesianGrid stroke={GRID_COLOR} vertical={false} />
                    <XAxis dataKey="name" tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <YAxis allowDecimals={false} tick={AXIS_TICK} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip />} cursor={{ fill: 'rgba(255,255,255,0.03)' }} />
                    <Bar dataKey="value" name="Issues" radius={[7, 7, 0, 0]} barSize={34}>
                      {priority_distribution.map((entry) => (
                        <Cell key={entry.priority} fill={PRIORITY_ACCENT[entry.priority]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                {priority_distribution.map((item) => (
                  <span key={item.priority} className="flex items-center gap-1.5 text-[11px] text-slate-400">
                    <span className="h-2 w-2 rounded-sm" style={{ backgroundColor: PRIORITY_ACCENT[item.priority] }} aria-hidden="true" />
                    {item.name}
                  </span>
                ))}
              </div>
            </section>

            <section className="glass-card p-5 sm:p-6 lg:col-span-2">
              <div className="mb-3 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-sm font-semibold text-white">Recent activity</h2>
                  <p className="mt-0.5 text-xs text-slate-500">The latest changes across projects and issues</p>
                </div>
                <Link to="/activity" className="inline-flex items-center gap-1 text-xs font-medium text-electric-400 transition hover:text-electric-300">
                  View timeline
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
              {recent_activities.length === 0 ? (
                <p className="py-12 text-center text-sm text-slate-500">No activity has been recorded yet.</p>
              ) : (
                <ul className="divide-y divide-white/[0.05]">
                  {recent_activities.map((activity) => (
                    <li key={activity.id} className="flex items-start gap-3.5 py-3.5 first:pt-1 last:pb-0">
                      <ActivityIcon action={activity.action} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm leading-relaxed text-slate-300">
                          <span className="font-medium text-slate-100">{activity.actor?.full_name ?? 'System'}</span>{' '}
                          {activity.message}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                          <span title={formatDateTime(activity.created_at)}>{formatRelativeTime(activity.created_at)}</span>
                          {activity.project && (
                            <>
                              <span className="h-1 w-1 rounded-full bg-slate-700" aria-hidden="true" />
                              <span className={cn('rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 font-mono text-[10px] text-slate-400')}>
                                {activity.project.key}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
