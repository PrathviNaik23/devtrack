import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowRight,
  CalendarDays,
  CheckCircle2,
  CircleDot,
  FolderKanban,
  LayoutGrid,
  ListChecks,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { projectsApi } from '../services/projects';
import { issuesApi } from '../services/issues';
import { getErrorMessage } from '../services/api';
import type { Issue, Project } from '../types';
import { formatDate, formatDateTime } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button, buttonStyles } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState } from '../components/ui/States';
import { ProgressBar } from '../components/ui/ProgressBar';
import { ProjectStatusBadge } from '../components/ui/Badge';
import { Avatar } from '../components/ui/Avatar';
import { IssueTable } from '../components/issues/IssueTable';
import { IssueFormModal } from '../components/issues/IssueFormModal';
import { ProjectFormModal } from '../components/projects/ProjectFormModal';

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { toast } = useToast();
  const canManage = user?.role === 'admin' || user?.role === 'project_manager';
  const isAdmin = user?.role === 'admin';

  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [issues, setIssues] = useState<Issue[]>([]);
  const [issuesTotal, setIssuesTotal] = useState(0);
  const [issuesLoading, setIssuesLoading] = useState(true);
  const [issuesError, setIssuesError] = useState('');
  const [issuesReloadKey, setIssuesReloadKey] = useState(0);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [editingIssue, setEditingIssue] = useState<Issue | null>(null);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setLoading(true);
    setError('');
    projectsApi
      .get(projectId)
      .then((result) => {
        if (!cancelled) setProject(result);
      })
      .catch((err) => {
        if (!cancelled) {
          setProject(null);
          setError(getErrorMessage(err, 'Could not load this project.'));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, reloadKey]);

  useEffect(() => {
    if (!projectId) return;
    let cancelled = false;
    setIssuesLoading(true);
    setIssuesError('');
    issuesApi
      .list({ project_id: projectId, page: 1, page_size: 6 })
      .then((result) => {
        if (cancelled) return;
        setIssues(result.items);
        setIssuesTotal(result.total);
      })
      .catch((err) => {
        if (!cancelled) setIssuesError(getErrorMessage(err, 'Could not load project issues.'));
      })
      .finally(() => {
        if (!cancelled) setIssuesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, issuesReloadKey]);

  const refreshAll = useCallback(() => {
    setReloadKey((value) => value + 1);
    setIssuesReloadKey((value) => value + 1);
  }, []);

  const handleDelete = async () => {
    if (!project) return;
    setDeleting(true);
    try {
      await projectsApi.remove(project.id);
      toast.success(`Project ${project.key} deleted.`);
      navigate('/projects', { replace: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not delete the project.'));
      setDeleting(false);
      setDeleteOpen(false);
    }
  };

  const backLink = { to: '/projects', label: 'All projects' };

  if (loading && !project) {
    return (
      <div className="animate-fade-in">
        <PageHeader backTo={backLink} eyebrow="Project" title="Loading project…" />
        <LoadingState label="Reading project details…" />
      </div>
    );
  }

  if (error && !project) {
    return (
      <div className="animate-fade-in">
        <PageHeader backTo={backLink} eyebrow="Project" title="Project unavailable" />
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      </div>
    );
  }

  if (!project) return null;

  const creatorsId = project.creator.id;

  return (
    <div className="animate-fade-in">
      <PageHeader
        backTo={backLink}
        eyebrow={`Project · ${project.key}`}
        title={project.name}
        description={project.description || 'No description has been added for this project yet.'}
        actions={
          <>
            <Link to={`/board?project_id=${project.id}`} className={buttonStyles('secondary', 'md')}>
              <LayoutGrid className="h-4 w-4" aria-hidden="true" />
              Board
            </Link>
            <Button
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingIssue(null);
                setIssueModalOpen(true);
              }}
            >
              New issue
            </Button>
            {canManage && (
              <Button variant="secondary" size="icon" onClick={() => setEditOpen(true)} aria-label="Edit project" title="Edit project">
                <Pencil className="h-4 w-4" />
              </Button>
            )}
            {isAdmin && (
              <Button variant="danger-ghost" size="icon" onClick={() => setDeleteOpen(true)} aria-label="Delete project" title="Delete project">
                <Trash2 className="h-4 w-4" />
              </Button>
            )}
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-3 lg:gap-5">
        <section className="glass-card p-5 sm:p-6 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-10 min-w-[52px] items-center justify-center rounded-xl bg-gradient-to-br from-electric-500 to-violet-500 px-2.5 font-mono text-xs font-bold tracking-wider text-white shadow-glow">
                {project.key}
              </span>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Delivery status</p>
                <div className="mt-1">
                  <ProjectStatusBadge status={project.status} />
                </div>
              </div>
            </div>
            <div className="text-right">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Overall progress</p>
              <p className="mt-0.5 text-2xl font-semibold tracking-tight text-white">{project.progress}%</p>
            </div>
          </div>

          <div className="mt-5">
            <ProgressBar value={project.progress} size="lg" label={`${project.name} progress`} />
            <p className="mt-2 text-xs text-slate-400">
              {project.completed_issues} of {project.total_issues} issues completed
              {project.open_issues > 0 ? ` · ${project.open_issues} still open` : project.total_issues > 0 ? ' · everything is done' : ''}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-3 gap-3">
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
              <div className="flex items-center gap-2 text-slate-500">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em]">Total issues</span>
              </div>
              <p className="mt-2 text-xl font-semibold text-white">{project.total_issues}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
              <div className="flex items-center gap-2 text-emerald-300/70">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em]">Completed</span>
              </div>
              <p className="mt-2 text-xl font-semibold text-white">{project.completed_issues}</p>
            </div>
            <div className="rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
              <div className="flex items-center gap-2 text-amber-300/70">
                <CircleDot className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="text-[10px] font-semibold uppercase tracking-[0.1em]">Open</span>
              </div>
              <p className="mt-2 text-xl font-semibold text-white">{project.open_issues}</p>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-x-8 gap-y-3 border-t border-white/[0.06] pt-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Start: <span className="font-medium text-slate-200">{project.start_date ? formatDate(project.start_date) : 'Not set'}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <CalendarDays className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              End: <span className="font-medium text-slate-200">{project.end_date ? formatDate(project.end_date) : 'Not set'}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <FolderKanban className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
              Created: <span className="font-medium text-slate-200">{formatDate(project.created_at)}</span>
            </span>
          </div>
        </section>

        <section className="glass-card flex flex-col p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Users className="h-4 w-4 text-electric-400" aria-hidden="true" />
                Project team
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">{project.members.length} assigned members</p>
            </div>
          </div>
          {project.members.length === 0 ? (
            <p className="text-sm text-slate-500">No team members are assigned yet.</p>
          ) : (
            <ul className="max-h-[292px] space-y-2 overflow-y-auto pr-1">
              {project.members.map((member) => (
                <li key={member.id} className="flex items-center gap-3 rounded-xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5">
                  <Avatar user={member} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 truncate text-xs font-medium text-slate-100">
                      <span className="truncate">{member.full_name}</span>
                      {member.id === creatorsId && (
                        <span className="rounded-full border border-violet/25 bg-violet/10 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-violet-300">
                          Creator
                        </span>
                      )}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">{member.email}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-auto pt-4">
            <p className="text-[11px] leading-relaxed text-slate-500">
              Project details created by {project.creator.full_name} · Updated {formatDateTime(project.updated_at)}
            </p>
          </div>
        </section>
      </div>

      <section className="glass-card mt-5 overflow-hidden">
        <div className="flex flex-col gap-2 border-b border-white/[0.06] px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div>
            <h2 className="text-sm font-semibold text-white">Recent issues</h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {issuesTotal} {issuesTotal === 1 ? 'issue' : 'issues'} in this project · newest first
            </p>
          </div>
          <Link
            to={`/issues?project_id=${project.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-electric-400 transition hover:text-electric-300"
          >
            View all issues
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </Link>
        </div>

        {issuesError ? (
          <div className="p-5">
            <ErrorState message={issuesError} onRetry={() => setIssuesReloadKey((value) => value + 1)} />
          </div>
        ) : issues.length === 0 && !issuesLoading ? (
          <div className="p-5">
            <EmptyState
              icon={CircleDot}
              title="No issues in this project yet"
              description="Create the first issue to start tracking bugs, features, improvements and technical debt."
              action={
                <Button
                  leftIcon={<Plus className="h-4 w-4" />}
                  onClick={() => {
                    setEditingIssue(null);
                    setIssueModalOpen(true);
                  }}
                >
                  Create first issue
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <IssueTable
              issues={issues}
              loading={issuesLoading}
              onEdit={(issue) => {
                setEditingIssue(issue);
                setIssueModalOpen(true);
              }}
              skeletonRows={5}
            />
            {issuesTotal > issues.length && (
              <div className="border-t border-white/[0.06] p-4 text-center">
                <Link to={`/issues?project_id=${project.id}`} className={buttonStyles('secondary', 'sm')}>
                  View all {issuesTotal} issues
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}
          </>
        )}
      </section>

      <ProjectFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        project={project}
        onSaved={(updated) => {
          setProject(updated);
          refreshAll();
        }}
      />

      <IssueFormModal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        issue={editingIssue}
        defaultProjectId={project.id}
        onSaved={() => refreshAll()}
      />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => void handleDelete()}
        title="Delete this project?"
        description={`This permanently deletes ${project.name}, including its ${project.total_issues} issues and all sprints. The activity timeline keeps a record, but the work cannot be recovered.`}
        confirmLabel="Delete project"
        loading={deleting}
      />
    </div>
  );
}
