import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CircleDot, Plus, Search, SlidersHorizontal, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useDebounce } from '../hooks/useDebounce';
import { issuesApi } from '../services/issues';
import { projectsApi } from '../services/projects';
import { teamApi } from '../services/team';
import { getErrorMessage } from '../services/api';
import type { Issue, Page, Project, TeamMember } from '../types';
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
  ISSUE_TYPE_LABELS,
  cn,
} from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState } from '../components/ui/States';
import { Pagination } from '../components/ui/Pagination';
import { IssueTable } from '../components/issues/IssueTable';
import { IssueFormModal } from '../components/issues/IssueFormModal';

const PAGE_SIZE = 10;

export function IssuesPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') ?? '';
  const projectId = searchParams.get('project_id') ?? '';
  const status = searchParams.get('status') ?? '';
  const priority = searchParams.get('priority') ?? '';
  const type = searchParams.get('type') ?? '';
  const assigneeId = searchParams.get('assignee_id') ?? '';
  const pageParam = Number(searchParams.get('page') ?? '1');
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;
  const newFlag = searchParams.get('new') === '1';

  const [searchInput, setSearchInput] = useState(search);
  const debouncedSearch = useDebounce(searchInput, 350);

  const [data, setData] = useState<Page<Issue> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Issue | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  // Keep the search input in sync when the URL changes (for example from the top bar).
  useEffect(() => {
    setSearchInput(search);
  }, [search]);

  // Push the debounced search text into the URL, but only once the debounce has caught up
  // with the input. This prevents a stale value from being written back after "Clear filters".
  useEffect(() => {
    if (debouncedSearch !== searchInput) return;
    const trimmed = debouncedSearch.trim();
    if (trimmed !== search) {
      updateParams({ search: trimmed || undefined, page: undefined });
    }
  }, [debouncedSearch, searchInput, search, updateParams]);

  // Open the create modal when arriving from a "New issue" link, then clean the URL.
  useEffect(() => {
    if (!newFlag) return;
    setEditingIssue(null);
    setModalOpen(true);
    updateParams({ new: undefined });
  }, [newFlag, updateParams]);

  // Reference data for filters and the form.
  useEffect(() => {
    let cancelled = false;
    Promise.all([projectsApi.list({ page_size: 100 }), teamApi.list()])
      .then(([projectPage, team]) => {
        if (cancelled) return;
        setProjects(projectPage.items);
        setMembers(team);
      })
      .catch(() => {
        // Filters still work without reference data; the issue list shows its own error if needed.
      });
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
        page,
        page_size: PAGE_SIZE,
        search: search.trim() || undefined,
        project_id: projectId || undefined,
        status: status || undefined,
        priority: priority || undefined,
        type: type || undefined,
        assignee_id: assigneeId && assigneeId !== 'unassigned' ? assigneeId : undefined,
        unassigned: assigneeId === 'unassigned' ? true : undefined,
      })
      .then((result) => {
        if (!cancelled) setData(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load issues.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [page, search, projectId, status, priority, type, assigneeId, reloadKey]);

  const hasFilters = useMemo(
    () => Boolean(search.trim() || projectId || status || priority || type || assigneeId),
    [search, projectId, status, priority, type, assigneeId],
  );

  const clearFilters = () => {
    setSearchInput('');
    setSearchParams({}, { replace: true });
  };

  const canDeleteIssue = useCallback(
    (issue: Issue) => {
      if (!user) return false;
      return user.role === 'admin' || user.role === 'project_manager' || issue.reporter.id === user.id;
    },
    [user],
  );

  const openCreate = () => {
    setEditingIssue(null);
    setModalOpen(true);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const removedKey = deleteTarget.key;
      await issuesApi.remove(deleteTarget.id);
      toast.success(`Issue ${removedKey} deleted.`);
      setDeleteTarget(null);
      if (data && data.items.length === 1 && page > 1) {
        updateParams({ page: String(page - 1) });
      } else {
        setReloadKey((value) => value + 1);
      }
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the issue.'));
    } finally {
      setDeleting(false);
    }
  };

  const pageHeader = (
    <PageHeader
      eyebrow="Work items"
      title="Issues"
      description="Search, triage and track bugs, features, improvements and technical debt across every project."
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
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              type="search"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="Search by title, description or issue key (for example ATL-104)…"
              aria-label="Search issues"
              className="field-input pl-10"
            />
          </div>
          {hasFilters && (
            <Button variant="secondary" onClick={clearFilters} leftIcon={<X className="h-3.5 w-3.5" />} className="sm:w-auto">
              Clear filters
            </Button>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          Refine results
        </div>

        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5">
          <select
            value={projectId}
            onChange={(event) => updateParams({ project_id: event.target.value || undefined, page: undefined })}
            aria-label="Filter by project"
            className={selectClass}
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
            onChange={(event) => updateParams({ status: event.target.value || undefined, page: undefined })}
            aria-label="Filter by status"
            className={selectClass}
          >
            <option value="">All statuses</option>
            {ISSUE_STATUSES.map((value) => (
              <option key={value} value={value}>
                {ISSUE_STATUS_LABELS[value]}
              </option>
            ))}
          </select>
          <select
            value={priority}
            onChange={(event) => updateParams({ priority: event.target.value || undefined, page: undefined })}
            aria-label="Filter by priority"
            className={selectClass}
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
            onChange={(event) => updateParams({ type: event.target.value || undefined, page: undefined })}
            aria-label="Filter by type"
            className={selectClass}
          >
            <option value="">All types</option>
            {ISSUE_TYPES.map((value) => (
              <option key={value} value={value}>
                {ISSUE_TYPE_LABELS[value]}
              </option>
            ))}
          </select>
          <select
            value={assigneeId}
            onChange={(event) => updateParams({ assignee_id: event.target.value || undefined, page: undefined })}
            aria-label="Filter by assignee"
            className={cn(selectClass, 'col-span-2 md:col-span-1')}
          >
            <option value="">All assignees</option>
            <option value="unassigned">Unassigned</option>
            {members.map((member) => (
              <option key={member.user_id} value={member.user_id}>
                {member.full_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-xs text-slate-500">
          <span>
            {loading && !data ? (
              'Loading issues…'
            ) : (
              <>
                <span className="font-medium text-slate-200">{data?.total ?? 0}</span>{' '}
                {(data?.total ?? 0) === 1 ? 'issue' : 'issues'} found
              </>
            )}
          </span>
          <span className="hidden sm:inline">Tip: click any row to open and edit it.</span>
        </div>
      </div>

      {error ? (
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : data && data.items.length === 0 && !loading ? (
        <EmptyState
          icon={CircleDot}
          title={hasFilters ? 'No issues match these filters' : 'No issues yet'}
          description={
            hasFilters
              ? 'Try a broader search or remove a filter. Filters combine, so every selected value must match.'
              : 'Create the first issue to start tracking work for your team.'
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
        <div className="glass-card overflow-hidden">
          <IssueTable
            issues={data?.items ?? []}
            loading={loading}
            onEdit={(issue) => {
              setEditingIssue(issue);
              setModalOpen(true);
            }}
            onDelete={(issue) => setDeleteTarget(issue)}
            canDelete={canDeleteIssue}
            skeletonRows={PAGE_SIZE}
          />
        </div>
      )}

      {data && !error && (
        <Pagination
          page={data.page}
          pages={data.pages}
          total={data.total}
          pageSize={data.page_size}
          onPageChange={(nextPage) => updateParams({ page: nextPage > 1 ? String(nextPage) : undefined })}
          itemLabel="issues"
          className="mt-5"
        />
      )}

      <IssueFormModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        issue={editingIssue}
        defaultProjectId={projectId || undefined}
        onSaved={() => setReloadKey((value) => value + 1)}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
        title={deleteTarget ? `Delete ${deleteTarget.key}?` : 'Delete issue?'}
        description={
          deleteTarget
            ? `"${deleteTarget.title}" will be permanently removed, including its sprint assignment. The activity timeline keeps a record of the deletion.`
            : ''
        }
        confirmLabel="Delete issue"
        loading={deleting}
      />
    </div>
  );
}
