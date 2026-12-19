import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Check } from 'lucide-react';
import type { Project, ProjectStatus, TeamMember } from '../../types';
import { teamApi } from '../../services/team';
import { projectsApi } from '../../services/projects';
import { getErrorMessage } from '../../services/api';
import { useAuth } from '../../context/AuthContext';
import { useToast } from '../../context/ToastContext';
import {
  PROJECT_STATUSES,
  PROJECT_STATUS_LABELS,
  ROLE_LABELS,
  cn,
} from '../../utils/format';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';

interface ProjectFormModalProps {
  open: boolean;
  onClose: () => void;
  project?: Project | null;
  onSaved: (project: Project) => void;
}

interface FieldErrors {
  name?: string;
  key?: string;
  start_date?: string;
}

export function ProjectFormModal({ open, onClose, project, onSaved }: ProjectFormModalProps) {
  const { user } = useAuth();
  const { toast } = useToast();
  const isEdit = Boolean(project);

  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<ProjectStatus>('planning');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [memberIds, setMemberIds] = useState<number[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [membersLoading, setMembersLoading] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setName(project?.name ?? '');
    setKey(project?.key ?? '');
    setDescription(project?.description ?? '');
    setStatus(project?.status ?? 'planning');
    setStartDate(project?.start_date ?? '');
    setEndDate(project?.end_date ?? '');
    setMemberIds(project ? project.members.map((member) => member.id) : user ? [user.id] : []);
    setErrors({});
    setApiError('');
    setSaving(false);

    setMembersLoading(true);
    teamApi
      .list()
      .then((team) => {
        if (!cancelled) setMembers(team);
      })
      .catch((error) => {
        if (!cancelled) toast.error(getErrorMessage(error, 'Could not load team members.'));
      })
      .finally(() => {
        if (!cancelled) setMembersLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, project?.id]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const toggleMember = (userId: number) => {
    if (project && user && userId === project.creator.id) return;
    setMemberIds((current) =>
      current.includes(userId) ? current.filter((id) => id !== userId) : [...current, userId],
    );
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    const nextErrors: FieldErrors = {};
    if (name.trim().length < 2) nextErrors.name = 'Use at least 2 characters for the project name.';
    if (!isEdit) {
      const normalisedKey = key.trim().toUpperCase();
      if (!/^[A-Z][A-Z0-9]{1,7}$/.test(normalisedKey)) {
        nextErrors.key = 'Use 2–8 letters or numbers, starting with a letter (for example ATL).';
      }
    }
    if (startDate && endDate && endDate < startDate) {
      nextErrors.start_date = 'The end date cannot be before the start date.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const payload = {
        name: name.trim(),
        description: description.trim(),
        status,
        start_date: startDate || null,
        end_date: endDate || null,
        member_ids: memberIds,
      };
      const saved = project
        ? await projectsApi.update(project.id, payload)
        : await projectsApi.create({ ...payload, key: key.trim().toUpperCase() });
      toast.success(`Project ${saved.key} ${isEdit ? 'updated' : 'created'}.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not save the project. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      eyebrow={project ? `${project.key} · Project settings` : 'New project'}
      title={project ? 'Edit project' : 'Create project'}
      description={
        project
          ? 'Update the brief, timeline, status and team for this project.'
          : 'Give the project a clear name and key. You can refine details and add more members later.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="project-form" loading={saving}>
            {project ? 'Save changes' : 'Create project'}
          </Button>
        </>
      }
    >
      <form id="project-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {apiError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_150px]">
          <div>
            <label htmlFor="project-name" className="field-label">
              Project name
            </label>
            <input
              id="project-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
              }}
              placeholder="Atlas Commerce Platform"
              maxLength={140}
              className={cn('field-input', errors.name && 'border-rose-400/60')}
              aria-invalid={Boolean(errors.name)}
              disabled={saving}
              autoFocus
            />
            {errors.name && <p className="mt-1.5 text-xs text-rose-300">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="project-key" className="field-label">
              Key
            </label>
            <input
              id="project-key"
              type="text"
              value={key}
              onChange={(event) => {
                setKey(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8));
                if (errors.key) setErrors((current) => ({ ...current, key: undefined }));
              }}
              placeholder="ATL"
              maxLength={8}
              className={cn('field-input font-mono uppercase tracking-wider', errors.key && 'border-rose-400/60')}
              aria-invalid={Boolean(errors.key)}
              disabled={isEdit || saving}
            />
            {errors.key ? (
              <p className="mt-1.5 text-xs text-rose-300">{errors.key}</p>
            ) : (
              <p className="mt-1.5 text-[11px] text-slate-500">{isEdit ? 'Keys are permanent.' : 'Used in issue IDs, e.g. ATL-101.'}</p>
            )}
          </div>
        </div>

        <div>
          <label htmlFor="project-description" className="field-label">
            Description
          </label>
          <textarea
            id="project-description"
            rows={3}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="What does this project deliver? What is in scope right now?"
            maxLength={3000}
            className="field-input resize-y leading-relaxed"
            disabled={saving}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label htmlFor="project-status" className="field-label">
              Status
            </label>
            <select
              id="project-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as ProjectStatus)}
              className="field-input"
              disabled={saving}
            >
              {PROJECT_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {PROJECT_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="project-start" className="field-label">
              Start date
            </label>
            <input
              id="project-start"
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                if (errors.start_date) setErrors((current) => ({ ...current, start_date: undefined }));
              }}
              className={cn('field-input', errors.start_date && 'border-rose-400/60')}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="project-end" className="field-label">
              End date
            </label>
            <input
              id="project-end"
              type="date"
              value={endDate}
              onChange={(event) => {
                setEndDate(event.target.value);
                if (errors.start_date) setErrors((current) => ({ ...current, start_date: undefined }));
              }}
              className={cn('field-input', errors.start_date && 'border-rose-400/60')}
              disabled={saving}
            />
          </div>
        </div>
        {errors.start_date && <p className="-mt-2 text-xs text-rose-300">{errors.start_date}</p>}

        <div>
          <div className="mb-2 flex items-center justify-between gap-3">
            <span className="field-label mb-0">Project team</span>
            <span className="text-[11px] text-slate-500">{memberIds.length} selected</span>
          </div>
          {membersLoading ? (
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm text-slate-500">Loading team…</div>
          ) : members.length === 0 ? (
            <div className="rounded-xl border border-white/[0.07] bg-white/[0.02] p-4 text-sm text-slate-500">No team members available.</div>
          ) : (
            <div className="grid max-h-[220px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {members.map((member) => {
                const selected = memberIds.includes(member.user_id);
                const locked = Boolean(project && user && member.user_id === project.creator.id);
                return (
                  <button
                    key={member.id}
                    type="button"
                    onClick={() => toggleMember(member.user_id)}
                    disabled={locked || saving}
                    aria-pressed={selected}
                    className={cn(
                      'flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric/50',
                      selected
                        ? 'border-electric/40 bg-electric/10'
                        : 'border-white/[0.07] bg-white/[0.02] hover:border-white/15 hover:bg-white/[0.05]',
                      locked && 'cursor-not-allowed opacity-80',
                    )}
                    title={locked ? 'The project creator always stays on the project.' : undefined}
                  >
                    <Avatar user={{ full_name: member.full_name, avatar_color: member.avatar_color }} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium text-slate-100">{member.full_name}</span>
                      <span className="block truncate text-[11px] text-slate-500">{ROLE_LABELS[member.role]}</span>
                    </span>
                    <span
                      className={cn(
                        'flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition',
                        selected ? 'border-electric-400 bg-electric-500 text-white' : 'border-white/15 bg-white/[0.03]',
                      )}
                      aria-hidden="true"
                    >
                      {selected && <Check className="h-3 w-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
          <p className="mt-2 text-[11px] text-slate-500">The project creator always stays on the project.</p>
        </div>
      </form>
    </Modal>
  );
}
