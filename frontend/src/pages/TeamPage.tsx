import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  CircleDot,
  ListTodo,
  Mail,
  Pencil,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { teamApi } from '../services/team';
import { getErrorMessage } from '../services/api';
import type { Issue, Page, TeamMember } from '../types';
import { ROLE_LABELS, cn } from '../utils/format';
import { PageHeader } from '../components/ui/PageHeader';
import { Button, buttonStyles } from '../components/ui/Button';
import { ConfirmDialog } from '../components/ui/ConfirmDialog';
import { EmptyState, ErrorState, LoadingState, Skeleton } from '../components/ui/States';
import { StatCard } from '../components/ui/StatCard';
import { ProgressBar } from '../components/ui/ProgressBar';
import { Avatar } from '../components/ui/Avatar';
import { Pagination } from '../components/ui/Pagination';
import { Modal } from '../components/ui/Modal';
import { PriorityBadge, RoleBadge, StatusBadge, TypeBadge } from '../components/ui/Badge';
import { MemberFormModal } from '../components/team/MemberFormModal';

const TASKS_PAGE_SIZE = 6;

export function TeamPage() {
  const { user, refreshUser } = useAuth();
  const { toast } = useToast();
  const isAdmin = user?.role === 'admin';

  const [members, setMembers] = useState<TeamMember[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [removeTarget, setRemoveTarget] = useState<TeamMember | null>(null);
  const [removing, setRemoving] = useState(false);

  const [tasksMember, setTasksMember] = useState<TeamMember | null>(null);
  const [tasksData, setTasksData] = useState<Page<Issue> | null>(null);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState('');
  const [tasksPage, setTasksPage] = useState(1);
  const [tasksReloadKey, setTasksReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    teamApi
      .list()
      .then((result) => {
        if (!cancelled) setMembers(result);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load team members.'));
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  useEffect(() => {
    if (!tasksMember) return;
    let cancelled = false;
    setTasksLoading(true);
    setTasksError('');
    teamApi
      .tasks(tasksMember.id, tasksPage, TASKS_PAGE_SIZE)
      .then((result) => {
        if (!cancelled) setTasksData(result);
      })
      .catch((err) => {
        if (!cancelled) setTasksError(getErrorMessage(err, 'Could not load assigned tasks.'));
      })
      .finally(() => {
        if (!cancelled) setTasksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tasksMember, tasksPage, tasksReloadKey]);

  const openAddMember = () => {
    setEditingMember(null);
    setMemberModalOpen(true);
  };

  const openEditMember = (member: TeamMember) => {
    setEditingMember(member);
    setMemberModalOpen(true);
  };

  const openTasks = (member: TeamMember) => {
    setTasksData(null);
    setTasksError('');
    setTasksPage(1);
    setTasksMember(member);
  };

  const handleMemberSaved = useCallback(
    (saved: TeamMember) => {
      setReloadKey((value) => value + 1);
      if (user && saved.user_id === user.id) {
        void refreshUser();
      }
    },
    [user, refreshUser],
  );

  const handleRemove = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    try {
      const name = removeTarget.full_name;
      await teamApi.remove(removeTarget.id);
      toast.success(`${name} was removed from the workspace.`);
      setRemoveTarget(null);
      setReloadKey((value) => value + 1);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Could not remove the team member.'));
    } finally {
      setRemoving(false);
    }
  };

  const summary = (() => {
    const list = members ?? [];
    const assigned = list.reduce((sum, member) => sum + member.workload.assigned_total, 0);
    const open = list.reduce((sum, member) => sum + member.workload.open, 0);
    const done = list.reduce((sum, member) => sum + member.workload.done, 0);
    const rate = assigned > 0 ? Math.round((done / assigned) * 1000) / 10 : 0;
    return { assigned, open, done, rate };
  })();

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="People"
        title="Team"
        description="See who is in the workspace, what they own and how work is distributed. Admins manage access and roles."
        actions={
          isAdmin ? (
            <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={openAddMember}>
              Add member
            </Button>
          ) : undefined
        }
      />

      {error && !members ? (
        <ErrorState message={error} onRetry={() => setReloadKey((value) => value + 1)} />
      ) : loading && !members ? (
        <LoadingState label="Loading your team…" />
      ) : members ? (
        <>
          <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <StatCard label="Team members" value={members.length} hint="People with workspace access" icon={Users} tone="blue" />
            <StatCard label="Open assignments" value={summary.open} hint={`${summary.assigned} total assignments`} icon={CircleDot} tone="amber" />
            <StatCard label="Completed assignments" value={summary.done} hint="Assigned issues in Done" icon={CheckCircle2} tone="emerald" />
            <StatCard label="Team completion rate" value={`${summary.rate}%`} hint="Completed ÷ assigned issues" icon={TrendingUp} tone="violet" />
          </div>

          <div className="mb-4 mt-7 flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-white">Team members</h2>
              <p className="mt-0.5 text-xs text-slate-500">Workload is calculated from open and completed issues assigned to each person.</p>
            </div>
          </div>

          {members.length === 0 ? (
            <EmptyState
              icon={Users}
              title="No team members yet"
              description="Add your first teammate to start assigning issues and tracking workload."
              action={isAdmin ? <Button leftIcon={<UserPlus className="h-4 w-4" />} onClick={openAddMember}>Add member</Button> : undefined}
            />
          ) : (
            <div className={cn('grid gap-4 md:grid-cols-2 2xl:grid-cols-3', loading && 'opacity-60 transition')}>
              {members.map((member) => {
                const isSelf = user?.id === member.user_id;
                const workload = member.workload;
                const workloadTone = workload.completion_rate >= 70 ? 'emerald' : workload.open > 3 ? 'amber' : 'gradient';
                return (
                  <article key={member.id} className="glass-card flex flex-col p-5 transition duration-200 hover:border-white/15">
                    <div className="flex items-start gap-3.5">
                      <Avatar user={{ full_name: member.full_name, avatar_color: member.avatar_color }} size="lg" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="truncate text-sm font-semibold text-white">{member.full_name}</h3>
                          {isSelf && (
                            <span className="rounded-full border border-electric/25 bg-electric/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-electric-300">
                              You
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-xs text-slate-400">{member.job_title || ROLE_LABELS[member.role]}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-2">
                          <RoleBadge role={member.role} />
                          <span className="inline-flex min-w-0 items-center gap-1.5 text-[11px] text-slate-500">
                            <Mail className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{member.email}</span>
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="mt-5 rounded-xl border border-white/[0.06] bg-white/[0.025] p-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-500">Workload</span>
                        <span className="text-[11px] text-slate-400">
                          <span className="font-semibold text-slate-100">{workload.open}</span> open
                          <span className="mx-1.5 text-slate-600">·</span>
                          <span className="font-semibold text-slate-100">{workload.done}</span> done
                        </span>
                      </div>
                      <div className="mt-3">
                        <ProgressBar value={workload.completion_rate} tone={workloadTone} label={`${member.full_name} completion rate`} />
                        <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500">
                          <span>{workload.assigned_total} assigned {workload.assigned_total === 1 ? 'issue' : 'issues'}</span>
                          <span>{workload.completion_rate}% complete</span>
                        </div>
                      </div>
                      <div className="mt-3 grid grid-cols-4 gap-1.5">
                        {[
                          { label: 'To Do', value: workload.todo, color: 'text-slate-200' },
                          { label: 'Doing', value: workload.in_progress, color: 'text-electric-300' },
                          { label: 'Review', value: workload.in_review, color: 'text-violet-300' },
                          { label: 'Done', value: workload.done, color: 'text-emerald-300' },
                        ].map((item) => (
                          <div key={item.label} className="rounded-lg border border-white/[0.05] bg-white/[0.02] px-2 py-2 text-center">
                            <p className={cn('text-sm font-semibold', item.color)}>{item.value}</p>
                            <p className="mt-0.5 text-[9px] font-semibold uppercase tracking-wider text-slate-500">{item.label}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 flex items-center gap-2 border-t border-white/[0.06] pt-4">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="flex-1"
                        leftIcon={<ListTodo className="h-3.5 w-3.5" />}
                        onClick={() => openTasks(member)}
                      >
                        View tasks
                      </Button>
                      {isAdmin && (
                        <>
                          <button
                            type="button"
                            className="icon-button"
                            onClick={() => openEditMember(member)}
                            aria-label={`Edit role for ${member.full_name}`}
                            title="Edit role and job title"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            className="icon-button hover:border-rose-400/30 hover:bg-rose-400/10 hover:text-rose-300"
                            onClick={() => setRemoveTarget(member)}
                            disabled={isSelf}
                            aria-label={`Remove ${member.full_name}`}
                            title={isSelf ? 'You cannot remove yourself' : 'Remove from workspace'}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {!isAdmin && (
            <p className="mt-6 flex items-center gap-2 text-xs text-slate-500">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              Only admins can add members, change roles or remove people. You can view every member and their tasks.
            </p>
          )}
        </>
      ) : null}

      <MemberFormModal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        member={editingMember}
        onSaved={handleMemberSaved}
      />

      <ConfirmDialog
        open={Boolean(removeTarget)}
        onClose={() => setRemoveTarget(null)}
        onConfirm={() => void handleRemove()}
        title={removeTarget ? `Remove ${removeTarget.full_name}?` : 'Remove member?'}
        description={
          removeTarget
            ? `${removeTarget.full_name} will lose access to this workspace immediately and be removed from all project teams. Their ${removeTarget.workload.open} open ${removeTarget.workload.open === 1 ? 'task becomes' : 'tasks become'} unassigned. Activity history stays.`
            : ''
        }
        confirmLabel="Remove member"
        loading={removing}
      />

      <Modal
        open={Boolean(tasksMember)}
        onClose={() => setTasksMember(null)}
        size="lg"
        eyebrow="Assigned work"
        title={tasksMember ? `${tasksMember.full_name}'s tasks` : 'Assigned tasks'}
        description={
          tasksData
            ? `${tasksData.total} ${tasksData.total === 1 ? 'issue is' : 'issues are'} assigned to ${tasksMember?.full_name ?? 'this member'}.`
            : 'Loading assigned issues…'
        }
        footer={
          <>
            <Button variant="secondary" onClick={() => setTasksMember(null)}>
              Close
            </Button>
            {tasksMember && (
              <Link
                to={`/issues?assignee_id=${tasksMember.user_id}`}
                className={buttonStyles('primary', 'md')}
                onClick={() => setTasksMember(null)}
              >
                Open in Issues
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </>
        }
      >
        {tasksError ? (
          <ErrorState
            message={tasksError}
            onRetry={() => setTasksReloadKey((value) => value + 1)}
            className="border-none bg-transparent px-2 py-8 shadow-none"
          />
        ) : tasksLoading && !tasksData ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, index) => (
              <div key={index} className="rounded-xl border border-white/[0.06] p-4">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="mt-2 h-4 w-3/4" />
                <Skeleton className="mt-3 h-5 w-32 rounded-full" />
              </div>
            ))}
          </div>
        ) : tasksData && tasksData.items.length === 0 ? (
          <EmptyState
            icon={ListTodo}
            title="No tasks assigned"
            description={`${tasksMember?.full_name ?? 'This member'} has no issues assigned right now. Assign work from the Issues page or a kanban card.`}
            className="border-none px-2"
          />
        ) : tasksData ? (
          <>
            <ul className={cn('space-y-2.5', tasksLoading && 'opacity-60 transition')}>
              {tasksData.items.map((issue) => (
                <li key={issue.id} className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-[11px] font-medium text-slate-400">{issue.key}</span>
                    <TypeBadge type={issue.type} />
                    <PriorityBadge priority={issue.priority} />
                    <span className="ml-auto">
                      <StatusBadge status={issue.status} />
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium leading-snug text-slate-100">{issue.title}</p>
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    {issue.project.key} · {issue.project.name}
                  </p>
                </li>
              ))}
            </ul>
            <Pagination
              page={tasksData.page}
              pages={tasksData.pages}
              total={tasksData.total}
              pageSize={tasksData.page_size}
              onPageChange={setTasksPage}
              itemLabel="tasks"
              className="mt-4"
            />
          </>
        ) : null}
      </Modal>
    </div>
  );
}
