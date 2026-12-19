import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  closestCorners,
  pointerWithin,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';
import { CalendarDays, CircleDot, Plus, Search, UserRound, X } from 'lucide-react';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import { issuesApi } from '../services/issues';
import { projectsApi } from '../services/projects';
import { getErrorMessage } from '../services/api';
import type { Issue, IssueStatus, Project } from '../types';
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
  ISSUE_TYPE_LABELS,
  STATUS_ACCENT,
  cn,
  formatDateOnly,
  isOverdue,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { EmptyState, ErrorState, Skeleton } from '../components/ui/States';
import { Avatar } from '../components/ui/Avatar';
import { PriorityBadge, TypeIcon } from '../components/ui/Badge';
import { IssueFormModal } from '../components/issues/IssueFormModal';

const COLUMNS: Array<{ status: IssueStatus; hint: string }> = [
  { status: 'todo', hint: 'Ready to be picked up' },
  { status: 'in_progress', hint: 'Actively being worked on' },
  { status: 'in_review', hint: 'Waiting for review or QA' },
  { status: 'done', hint: 'Completed and verified' },
];

const collisionDetection: CollisionDetection = (args) => {
  const pointerCollisions = pointerWithin(args);
  return pointerCollisions.length > 0 ? pointerCollisions : closestCorners(args);
};

function IssueCardBody({ issue, overlay = false }: { issue: Issue; overlay?: boolean }) {
  const overdue = isOverdue(issue.due_date, issue.status);
  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="font-mono text-[11px] font-medium text-slate-400">{issue.key}</span>
        <PriorityBadge priority={issue.priority} />
      </div>
      <h3 className={cn('mt-2.5 text-sm font-medium leading-snug text-slate-100', overlay ? 'line-clamp-3' : 'line-clamp-2')}>
        {issue.title}
      </h3>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-slate-400">
          <TypeIcon type={issue.type} className="shrink-0" />
          <span className="truncate">
            {ISSUE_TYPE_LABELS[issue.type]}
            {issue.project ? ` · ${issue.project.key}` : ''}
          </span>
        </span>
        {issue.due_date && (
          <span className={cn('inline-flex shrink-0 items-center gap-1 text-[11px]', overdue ? 'font-medium text-rose-300' : 'text-slate-500')}>
            <CalendarDays className="h-3 w-3" aria-hidden="true" />
            {formatDateOnly(issue.due_date)}
          </span>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
        {issue.assignee ? (
          <span className="flex min-w-0 items-center gap-2">
            <Avatar user={issue.assignee} size="xs" />
            <span className="truncate text-[11px] text-slate-300">{issue.assignee.full_name}</span>
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 text-[11px] italic text-slate-500">
            <UserRound className="h-3.5 w-3.5" aria-hidden="true" />
            Unassigned
          </span>
        )}
        {issue.sprint && (
          <span className="max-w-[120px] truncate rounded-md border border-violet/20 bg-violet/10 px-1.5 py-0.5 text-[10px] font-medium text-violet-300" title={issue.sprint.name}>
            {issue.sprint.name.split('·')[0].trim()}
          </span>
        )}
      </div>
    </>
  );
}

function DraggableIssueCard({ issue, onOpen }: { issue: Issue; onOpen: (issue: Issue) => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `issue-${issue.id}`,
    data: { issue },
  });

  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      onClick={() => onOpen(issue)}
      style={{ touchAction: 'none' } as CSSProperties}
      aria-label={`${issue.key}: ${issue.title}. Drag to change status, or press Enter to edit.`}
      className={cn(
        'group cursor-grab select-none rounded-xl border border-white/[0.07] bg-white/[0.035] p-4 shadow-[0_12px_30px_-24px_rgba(0,0,0,0.9)] transition duration-200 hover:border-electric/35 hover:bg-white/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/60 active:cursor-grabbing',
        isDragging && 'opacity-30',
      )}
    >
      <IssueCardBody issue={issue} />
    </div>
  );
}

function BoardColumn({
  status,
  hint,
  issues,
  onOpen,
}: {
  status: IssueStatus;
  hint: string;
  issues: Issue[];
  onOpen: (issue: Issue) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <section
      ref={setNodeRef}
      aria-label={`${ISSUE_STATUS_LABELS[status]} column`}
      className={cn(
        'flex min-h-[420px] flex-col rounded-2xl border bg-panel/55 backdrop-blur-xl transition duration-200 xl:min-h-[560px]',
        isOver ? 'border-electric/50 bg-electric/[0.05] shadow-glow' : 'border-white/[0.07]',
      )}
    >
      <header className="flex items-start justify-between gap-2 border-b border-white/[0.06] px-4 py-3.5">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_ACCENT[status] }} aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">{ISSUE_STATUS_LABELS[status]}</h2>
            <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-slate-300">
              {issues.length}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">{hint}</p>
        </div>
      </header>
      <div className="flex flex-1 flex-col gap-3 p-3">
        {issues.length === 0 ? (
          <div
            className={cn(
              'flex flex-1 items-center justify-center rounded-xl border border-dashed px-3 py-8 text-center text-xs transition',
              isOver ? 'border-electric/40 text-electric-300' : 'border-white/[0.08] text-slate-600',
            )}
          >
            {isOver ? 'Release to move this issue here' : 'Drop issues here'}
          </div>
        ) : (
          issues.map((issue) => <DraggableIssueCard key={issue.id} issue={issue} onOpen={onOpen} />)
        )}
      </div>
    </section>
  );
}

function BoardSkeleton() {
  return (
    <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-4">
      {COLUMNS.map((column) => (
        <div key={column.status} className="rounded-2xl border border-white/[0.07] bg-panel/55 p-3.5">
          <Skeleton className="h-5 w-28" />
          <Skeleton className="mt-2 h-3 w-36" />
          <div className="mt-4 space-y-3">
            {Array.from({ length: column.status === 'todo' ? 3 : 2 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-4">
                <div className="flex justify-between">
                  <Skeleton className="h-3 w-14" />
                  <Skeleton className="h-5 w-16 rounded-full" />
                </div>
                <Skeleton className="mt-3 h-4 w-full" />
                <Skeleton className="mt-2 h-4 w-2/3" />
                <div className="mt-4 flex justify-between">
                  <Skeleton className="h-3 w-24" />
                  <Skeleton className="h-3 w-14" />
                </div>
                <Skeleton className="mt-3 h-7 w-full" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function BoardPage() {
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') ?? '';
  const projectId = searchParams.get('project_id') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const type = searchParams.get('type') ?? '';

  const [searchInput, setSearchInput] = useState(search);
  const debouncedSearch = useDebounce(searchInput, 350);
  const [projects, setProjects] = useState<Project[]>([]);

  const [issues, setIssues] = useState<Issue[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [activeIssue, setActiveIssue] = useState<Issue | null>(null);
  const suppressClickRef = useRef(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor),
  );

  const updateParams = useCallback(
    (changes: Record<string, string | undefined>) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          Object.entries(changes).forEach(([key, value]) => {
            if (value === undefined || value === '') next.delete(key);
            else next.set(key, value);
          });
          return next;
        },
        { replace: true },
      );
    },
    [setSearchParams],
  );

  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  useEffect(() => {
    if (debouncedSearch !== searchInput) return;
    const trimmed = debouncedSearch.trim();
    if (trimmed !== search) updateParams({ search: trimmed || undefined });
  }, [debouncedSearch, searchInput, search, updateParams]);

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
    issuesApi
      .list({
        page: 1,
        page_size: 100,
        search: search.trim() || undefined,
        project_id: projectId || undefined,
        priority: priority || undefined,
        type: type || undefined,
      })
      .then((result) => {
        if (cancelled) return;
        setIssues(result.items);
        setTotal(result.total);
        setLoaded(true);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load the board.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, projectId, priority, type, reloadKey]);

  const hasFilters = Boolean(search.trim() || projectId || priority || type);

  const grouped = useMemo(() => {
    const map: Record<IssueStatus, Issue[]> = { todo: [], in_progress: [], in_review: [], done: [] };
    issues.forEach((issue) => map[issue.status].push(issue));
    return map;
  }, [issues]);

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const openIssue = (issue: Issue) => {
    if (suppressClickRef.current) return;
    setEditingIssue(issue);
    setModalOpen(true);
  };

  const openCreate = () => {
    setEditingIssue(null);
    setModalOpen(true);
  };

  const handleDragStart = (event: DragStartEvent) => {
    const dragged = issues.find((issue) => `issue-${issue.id}` === String(event.active.id));
    setActiveIssue(dragged ?? null);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const dragged = activeIssue ?? issues.find((issue) => `issue-${issue.id}` === String(event.active.id)) ?? null;
    setActiveIssue(null);
    if (!dragged || !event.over) return;

    const targetStatus = String(event.over.id) as IssueStatus;
    if (!ISSUE_STATUSES.includes(targetStatus) || targetStatus === dragged.status) return;

    // A drag ends with a click event in some browsers. Block that click so the edit modal stays closed.
    suppressClickRef.current = true;
    window.setTimeout(() => {
      suppressClickRef.current = false;
    }, 180);

    const snapshot = issues;
    setIssues((current) =>
      current.map((issue) => (issue.id === dragged.id ? { ...issue, status: targetStatus } : issue)),
    );

    void (async () => {
      try {
        const updated = await issuesApi.update(dragged.id, { status: targetStatus });
        setIssues((current) => current.map((issue) => (issue.id === updated.id ? updated : issue)));
        toast.success(`${updated.key} moved to ${ISSUE_STATUS_LABELS[targetStatus]}.`);
      } catch (err) {
        setIssues(snapshot);
        toast.error(getErrorMessage(err, 'Could not move the issue. The board was restored.'));
      }
    })();
  };

  const pageHeader = (
    <PageHeader
      eyebrow="Kanban"
      title="Board"
      description="Drag issues between columns to update their status. Every move is saved to the backend and recorded in activity."
      actions={
        <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
          New issue
        </Button>
      }
    />
  );

  const selectClass = 'field-input py-2 text-xs';

  return (
    <div className="animate-fade-in">
      {pageHeader}

      <div className="glass-card mb-5 space-y-3 p-3.5 sm:p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search issues on the board…"
              aria-label="Search issues on the board"
              className="field-input pl-10"
            />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:flex">
            <select
              value={projectId}
              onChange={(event) => updateParams({ project_id: event.target.value || undefined })}
              aria-label="Filter board by project"
              className={cn(selectClass, 'lg:w-48')}
            >
              <option value="">All projects</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
            <select
              value={priority}
              onChange={(event) => updateParams({ priority: event.target.value || undefined })}
              aria-label="Filter board by priority"
              className={cn(selectClass, 'lg:w-36')}
            >
              <option value="">All priorities</option>
              {ISSUE_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {ISSUE_PRIORITY_LABELS[value]}
                </option>
              ))}
            </select>
            <select
              value={type}
              onChange={(event) => updateParams({ type: event.target.value || undefined })}
              aria-label="Filter board by type"
              className={cn(selectClass, 'col-span-2 sm:col-span-1 lg:w-44')}
            >
              <option value="">All types</option>
              {ISSUE_TYPES.map((value) => (
                <option key={value} value={value}>
                  {ISSUE_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          {hasFilters && (
            <Button variant="ghost" size="sm" onClick={clearFilters} leftIcon={<X className="h-3.5 w-3.5" />}>
              Clear
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs text-slate-500">
          <span>
            <span className="font-medium text-slate-200">{loading && !loaded ? '…' : total}</span>{' '}
            {total === 1 ? 'issue' : 'issues'} on the board
            {total > issues.length ? ` · showing the first ${issues.length}` : ''}
          </span>
          <span className="hidden sm:inline">Drag a card to another column · Click a card to edit details</span>
        </div>
      </div>

      {error && !loaded ? (
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : !loaded ? (
        <BoardSkeleton />
      ) : (
        <>
          {error && (
            <div role="alert" className="mb-4 rounded-xl border border-rose-400/25 bg-rose-400/10 px-4 py-3 text-sm text-rose-200">
              {error}
            </div>
          )}

          {issues.length === 0 && !loading ? (
            <EmptyState
              icon={CircleDot}
              title={hasFilters ? 'No issues match these board filters' : 'The board is empty'}
              description={
                hasFilters
                  ? 'Clear or change the search and filters to bring cards back onto the board.'
                  : 'Create the first issue and it will appear in the To Do column, ready to be dragged through the workflow.'
              }
              action={
                hasFilters ? (
                  <Button variant="secondary" onClick={clearFilters}>
                    Clear filters
                  </Button>
                ) : (
                  <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreate}>
                    New issue
                  </Button>
                )
              }
            />
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={collisionDetection}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveIssue(null)}
            >
              <div className={cn('grid gap-4 transition lg:grid-cols-2 xl:grid-cols-4', loading && 'opacity-60')}>
                {COLUMNS.map((column) => (
                  <BoardColumn
                    key={column.status}
                    status={column.status}
                    hint={column.hint}
                    issues={grouped[column.status]}
                    onOpen={openIssue}
                  />
                ))}
              </div>
              <DragOverlay dropAnimation={{ duration: 180, easing: 'cubic-bezier(0.18, 0.67, 0.6, 1.22)' }}>
                {activeIssue ? (
                  <div className="w-[300px] rotate-2 cursor-grabbing rounded-xl border border-electric/50 bg-panel-2 p-4 shadow-glow-violet">
                    <IssueCardBody issue={activeIssue} overlay />
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          )}

          {activeIssue && (
            <p className="sr-only" role="status">
              Dragging {activeIssue.key}. Move over a column to change its status.
            </p>
          )}
        </>
      )}

      <IssueFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        issue={editingIssue}
        defaultProjectId={projectId || undefined}
        defaultStatus="todo"
        onSaved={() => setReloadKey((value) => value + 1)}
      />
    </div>
  );
}
