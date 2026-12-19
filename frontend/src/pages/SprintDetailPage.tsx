import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  CalendarRange,
  CheckCircle2,
  CircleDot,
  Clock,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { sprintsApi } from '../services/sprints';
import { issuesApi } from '../services/issues';
import { getErrorMessage } from '../services/api';
import type { Issue, SprintDetail } from '../types';
import { formatDateOnly, parseApiDate } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState, Skeleton } from '../components/ui/States';
import { ProgressBar } from '../components/ui/ProgressBar';
import { SprintStatusBadge, PriorityBadge, TypeIcon } from '../components/ui/Badge';
import { StatCard } from '../components/ui/StatCard';
import { IssueTable } from '../components/issues/IssueTable';
import { IssueFormModal } from '../components/issues/IssueFormModal';
import { SprintFormModal } from '../components/sprints/SprintFormModal';

function sprintDayCount(start: string, end: string): number {
  const startDate = parseApiDate(start);
  const endDate = parseApiDate(end);
  if (!startDate || !endDate) return 0;
  return Math.max(1, Math.round((endDate.getTime() - startDate.getTime()) / 86400000) + 1);
}

export function SprintDetailPage() {
  const { sprintId } = useParams<{ sprintId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user?.role === 'admin' || user?.role === 'project_manager';

  const [sprint, setSprint] = useState<SprintDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [backlogPool, setBacklogPool] = useState<Issue[]>([]);
  const [backlogLoading, setBacklogLoading] = useState(false);
  const [backlogError, setBacklogError] = useState('');
  const [backlogKey, setBacklogKey] = useState(0);
  const [backlogSearch, setBacklogSearch] = useState('');
  const [addingId, setAddingId] = useState<number | null>(null);
  const [removingId, setRemovingId] = useState<number | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  const [startOpen, setStartOpen] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [actionLoading, setActionLoading] = useState<'start' | 'complete' | 'delete' | null>(null);

  useEffect(() => {
    if (!sprintId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    sprintsApi
      .get(sprintId)
      .then((result) => {
        if (!cancelled) setSprint(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setSprint(null);
          setError(getErrorMessage(err, 'Could not load this sprint.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [sprintId, reloadKey]);

  const projectId = sprint?.project.id;

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setBacklogLoading(true);
    setBacklogError('');
    issuesApi
      .list({ project_id: projectId, page: 1, page_size: 100 })
      .then((result) => {
        if (!cancelled) setBacklogPool(result.items);
      })
      .catch((err) => {
        if (!cancelled) setBacklogError(getErrorMessage(err, 'Could not load the project backlog.'));
      })
      .finally(() => {
        if (!cancelled) setBacklogLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, backlogKey]);

  const refreshAll = useCallback(() => {
    setReloadKey((value) => value + 1);
    setBacklogKey((value) => value + 1);
  }, []);

  const backlog = useMemo(() => {
    const query = backlogSearch.trim().toLowerCase();
    return backlogPool
      .filter((issue) => !issue.sprint)
      .filter(
        (issue) =>
          !query ||
          issue.title.toLowerCase().includes(query) ||
          issue.key.toLowerCase().includes(query),
      );
  }, [backlogPool, backlogSearch]);

  const handleAdd = async (issue: Issue) => {
    if (!sprint) return;
    setAddingId(issue.id);
    try {
      const updated = await sprintsApi.addIssues(sprint.id, [issue.id]);
      setSprint(updated);
      setBacklogKey((value) => value + 1);
      toast.success(`${issue.key} added to the sprint.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not add the issue to this sprint.'));
    } finally {
      setAddingId(null);
    }
  };

  const handleRemove = async (issue: Issue) => {
    if (!sprint) return;
    setRemovingId(issue.id);
    try {
      const updated = await sprintsApi.removeIssue(sprint.id, issue.id);
      setSprint(updated);
      setBacklogKey((value) => value + 1);
      toast.success(`${issue.key} removed from the sprint and returned to the backlog.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove the issue from this sprint.'));
    } finally {
      setRemovingId(null);
    }
  };

  const handleStart = async () => {
    if (!sprint) return;
    setActionLoading('start');
    try {
      const updated = await sprintsApi.start(sprint.id);
      setSprint(updated);
      setStartOpen(false);
      toast.success(`“${updated.name}” is now active.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not start the sprint.'));
      setStartOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  const handleComplete = async () => {
    if (!sprint) return;
    setActionLoading('complete');
    try {
      const updated = await sprintsApi.complete(sprint.id);
      setSprint(updated);
      setCompleteOpen(false);
      toast.success(`“${updated.name}” completed with ${updated.completed_issues} of ${updated.total_issues} issues done.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not complete the sprint.'));
      setCompleteOpen(false);
    } finally {
      setActionLoading(null);
    }
  };

  const handleDelete = async () => {
    if (!sprint) return;
    setActionLoading('delete');
    try {
      await sprintsApi.remove(sprint.id);
      toast.success(`Sprint “${sprint.name}” deleted. Its issues are back in the backlog.`);
      navigate('/sprints', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the sprint.'));
      setActionLoading(null);
      setDeleteOpen(false);
    }
  };

  const backLink = { to: '/sprints', label: 'All sprints' };

  if (loading && !sprint) {
    return (
      <div className="animate-fade-in">
        <PageHeader backTo={backLink} eyebrow="Sprint" title="Loading sprint…" />
        <LoadingState label="Reading sprint plan…" />
      </div>
    );
  }

  if (error && !sprint) {
    return (
      <div className="animate-fade-in">
        <PageHeader backTo={backLink} eyebrow="Sprint" title="Sprint unavailable" />
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      </div>
    );
  }

  if (!sprint) return null;

  const editable = canManage && sprint.status !== 'completed';
  const days = sprintDayCount(sprint.start_date, sprint.end_date);

  return (
    <div className="animate-fade-in">
      <PageHeader
        backTo={backLink}
        eyebrow={`${sprint.project.key} · ${sprint.project.name}`}
        title={sprint.name}
        description={sprint.goal || 'No sprint goal has been set for this sprint yet.'}
        actions={
          <>
            {editable && (
              <Button variant="secondary" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit sprint" title="Edit sprint">
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {canManage && sprint.status === 'planned' && (
              <Button leftIcon={<Play className="h-4 w-4" />} onClick={() => setStartOpen(true)}>
                Start sprint
              </Button>
            )}
            {canManage && sprint.status === 'active' && (
              <Button leftIcon={<CheckCircle2 className="h-4 w-4" />} onClick={() => setCompleteOpen(true)}>
                Complete sprint
              </Button>
            )}
            {canManage && (
              <Button variant="danger-ghost" size="icon" onClick={() => setDeleteOpen(true)} aria-label="Delete sprint" title="Delete sprint">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Progress" value={`${sprint.progress}%`} hint={`${sprint.completed_issues} of ${sprint.total_issues} issues done`} icon={TrendingUp} tone="violet" />
        <StatCard label="Completed" value={sprint.completed_issues} hint="Issues in Done" icon={CheckCircle2} tone="emerald" />
        <StatCard label="Remaining" value={sprint.remaining_issues} hint="Issues still in flight" icon={Clock} tone="amber" />
        <StatCard label="Sprint length" value={`${days} ${days === 1 ? 'day' : 'days'}`} hint={`${formatDateOnly(sprint.start_date, true)} → ${formatDateOnly(sprint.end_date, true)}`} icon={CalendarRange} tone="blue" />
      </div>

      <section className="glass-card mt-5 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <SprintStatusBadge status={sprint.status} />
            <span className="text-xs text-slate-500">
              {formatDateOnly(sprint.start_date, true)} → {formatDateOnly(sprint.end_date, true)}
            </span>
          </div>
          <Link
            to={`/issues?project_id=${sprint.project.id}`}
            className="text-xs font-medium text-electric-400 transition hover:text-electric-300"
          >
            Open project issues
          </Link>
        </div>
        <div className="mt-4">
          <ProgressBar
            value={sprint.progress}
            size="lg"
            tone={sprint.status === 'completed' ? 'emerald' : 'gradient'}
            label={`${sprint.name} progress`}
          />
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
            <span>
              <span className="font-semibold text-emerald-300">{sprint.completed_issues} completed</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span className="font-semibold text-amber-300">{sprint.remaining_issues} remaining</span>
              <span className="mx-1.5 text-slate-600">·</span>
              <span>{sprint.total_issues} total</span>
            </span>
            <span className="font-semibold text-slate-100">{sprint.progress}% complete</span>
          </div>
        </div>
        {sprint.status === 'completed' && sprint.completed_at && (
          <p className="mt-4 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.06] px-3.5 py-2.5 text-xs text-emerald-200">
            Completed on {formatDateOnly(sprint.completed_at.slice(0, 10), true)}. This sprint is now read-only and remains available for reporting.
          </p>
        )}
      </section>

      <div className="mt-5 grid gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(320px,1fr)]">
        <section className="glass-card overflow-hidden">
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-sm font-semibold text-white">Sprint issues</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                {sprint.issues.length} {sprint.issues.length === 1 ? 'issue' : 'issues'} linked to this sprint
              </p>
            </div>
            {editable && (
              <Button variant="secondary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setEditingIssue(null); setIssueModalOpen(true); }}>
                New issue
              </Button>
            )}
          </div>
          {sprint.issues.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={CircleDot}
                title="No issues in this sprint yet"
                description={
                  editable
                    ? 'Add issues from the project backlog on the right, or create a new issue for this sprint.'
                    : 'This sprint does not contain any issues.'
                }
                action={
                  editable ? (
                    <Button leftIcon={<Plus className="h-4 w-4" />} onClick={() => { setEditingIssue(null); setIssueModalOpen(true); }}>
                      New issue
                    </Button>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <IssueTable
              issues={sprint.issues}
              onEdit={(issue) => {
                setEditingIssue(issue);
                setIssueModalOpen(true);
              }}
              onRemove={editable ? (issue) => void handleRemove(issue) : undefined}
              removingId={removingId}
            />
          )}
        </section>

        {editable ? (
          <section className="glass-card flex min-h-[320px] flex-col p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Add from backlog</h2>
                <p className="mt-0.5 text-xs text-slate-500">Unassigned project issues that are not in a sprint</p>
              </div>
              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                {backlogPool.filter((issue) => !issue.sprint).length} available
              </span>
            </div>

            <div className="relative mt-4">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search"
                value={backlogSearch}
                onChange={(event) => setBacklogSearch(event.target.value)}
                placeholder="Search the backlog…"
                aria-label="Search backlog issues"
                className="field-input py-2 pl-10 text-xs"
              />
            </div>

            <div className="mt-3 flex-1">
              {backlogError ? (
                <ErrorState message={backlogError} onRetry={() => setBacklogKey((value) => value + 1)} className="border-none bg-transparent px-2 py-10 shadow-none" />
              ) : backlogLoading && backlogPool.length === 0 ? (
                <div className="space-y-2.5">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div key={index} className="rounded-xl border border-white/[0.06] p-3.5">
                      <Skeleton className="h-3 w-14" />
                      <Skeleton className="mt-2 h-4 w-full" />
                      <Skeleton className="mt-2 h-4 w-2/3" />
                    </div>
                  ))}
                </div>
              ) : backlog.length === 0 ? (
                <div className="flex h-full min-h-[180px] flex-col items-center justify-center rounded-xl border border-dashed border-white/[0.08] px-4 py-8 text-center">
                  <CircleDot className="h-5 w-5 text-slate-600" aria-hidden="true" />
                  <p className="mt-2 text-sm font-medium text-slate-300">
                    {backlogPool.length === 0 ? 'No issues in this project yet' : backlogSearch.trim() ? 'No backlog issues match your search' : 'Backlog is empty'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-500">
                    {backlogPool.length === 0
                      ? 'Create an issue for this project, then add it to the sprint.'
                      : backlogSearch.trim()
                        ? 'Try a different title or issue key.'
                        : 'Every open issue in this project is already in a sprint.'}
                  </p>
                </div>
              ) : (
                <ul className="max-h-[430px] space-y-2 overflow-y-auto pr-1">
                  {backlog.map((issue) => (
                    <li key={issue.id} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 transition hover:border-white/15 hover:bg-white/[0.04]">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
                              <TypeIcon type={issue.type} />
                              {issue.key}
                            </span>
                            <PriorityBadge priority={issue.priority} />
                          </div>
                          <p className="mt-1.5 line-clamp-2 text-sm font-medium leading-snug text-slate-100">{issue.title}</p>
                        </div>
                        <Button
                          variant="secondary"
                          size="sm"
                          className="h-8 shrink-0 px-2.5"
                          loading={addingId === issue.id}
                          disabled={addingId !== null}
                          onClick={() => void handleAdd(issue)}
                          aria-label={`Add ${issue.key} to sprint`}
                        >
                          {addingId === issue.id ? '' : <Plus className="h-3.5 w-3.5" aria-hidden="true" />}
                          Add
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="mt-3 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-slate-500">
              An issue can be in one sprint at a time. Moving a card to Done on the board updates sprint progress automatically.
            </p>
          </section>
        ) : (
          <section className="glass-card flex flex-col p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-white">{sprint.status === 'completed' ? 'Sprint is read-only' : 'View only'}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              {sprint.status === 'completed'
                ? 'Completed sprints keep their issue list and results for reporting. Start a new sprint from the Sprints page to plan the next cycle.'
                : 'Only admins and project managers can edit sprints or change which issues are included.'}
            </p>
            {sprint.status === 'completed' && (
              <Link
                to="/sprints"
                className="mt-5 inline-flex items-center gap-1.5 text-xs font-medium text-electric-400 transition hover:text-electric-300"
              >
                Back to all sprints
              </Link>
            )}
          </section>
        )}
      </div>

      <SprintFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        sprint={sprint}
        onSaved={(updated) => setSprint(updated)}
      />

      <IssueFormModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        issue={editingIssue}
        defaultProjectId={sprint.project.id}
        onSaved={() => refreshAll()}
      />

      <ConfirmDialog
        open={startOpen}
        onClose={() => setStartOpen(false)}
        onConfirm={() => void handleStart()}
        title="Start this sprint?"
        description={`“${sprint.name}” will become the active sprint for ${sprint.project.name}. Only one sprint can be active in a project at a time.`}
        confirmLabel="Start sprint"
        tone="primary"
        loading={actionLoading === 'start'}
      />

      <ConfirmDialog
        open={completeOpen}
        onClose={() => setCompleteOpen(false)}
        onConfirm={() => void handleComplete()}
        title="Complete this sprint?"
        description={`${sprint.completed_issues} of ${sprint.total_issues} issues are currently done. The sprint becomes read-only, remaining issues stay linked for reporting, and a completion record is added to the activity timeline.`}
        confirmLabel="Complete sprint"
        tone="primary"
        loading={actionLoading === 'complete'}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
        title="Delete this sprint?"
        description={`“${sprint.name}” will be removed. Its ${sprint.total_issues} linked ${sprint.total_issues === 1 ? 'issue stays' : 'issues stay'} in ${sprint.project.name} and return to the backlog. This cannot be undone.`}
        confirmLabel="Delete sprint"
        loading={actionLoading === 'delete'}
      />
    </div>
  );
}
