import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import type { Issue, IssuePriority, IssueStatus, IssueType, Project, TeamMember } from '../../types';
import { issuesApi } from '../../services/issues';
import { projectsApi } from '../../services/projects';
import { teamApi } from '../../services/team';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import {
  ISSUE_PRIORITIES,
  ISSUE_PRIORITY_LABELS,
  ISSUE_STATUSES,
  ISSUE_STATUS_LABELS,
  ISSUE_TYPES,
  ISSUE_TYPE_LABELS,
  cn,
} from '../../utils/format';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface IssueFormModalProps {
  open: boolean;
  onClose: () => void;
  issue?: Issue | null;
  defaultProjectId?: number | string;
  defaultStatus?: IssueStatus;
  onSaved: (issue: Issue) => void;
}

interface FieldErrors {
  title?: string;
  project_id?: string;
}

export function IssueFormModal({ open, onClose, issue, defaultProjectId, defaultStatus = 'todo', onSaved }: IssueFormModalProps) {
  const { toast } = useToast();
  const isEdit = Boolean(issue);

  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [projectId, setProjectId] = useState('');
  const [type, setType] = useState<IssueType>('feature');
  const [priority, setPriority] = useState<IssuePriority>('medium');
  const [status, setStatus] = useState<IssueStatus>(defaultStatus);
  const [assigneeId, setAssigneeId] = useState('');
  const [dueDate, setDueDate] = useState('');

  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setTitle(issue?.title ?? '');
    setDescription(issue?.description ?? '');
    setProjectId(issue ? String(issue.project.id) : defaultProjectId ? String(defaultProjectId) : '');
    setType(issue?.type ?? 'feature');
    setPriority(issue?.priority ?? 'medium');
    setStatus(issue?.status ?? defaultStatus);
    setAssigneeId(issue?.assignee ? String(issue.assignee.id) : '');
    setDueDate(issue?.due_date ?? '');
    setErrors({});
    setApiError('');
    setSaving(false);

    setOptionsLoading(true);
    Promise.all([projectsApi.list({ page_size: 100 }), teamApi.list()])
      .then(([projectPage, team]) => {
        if (cancelled) return;
        setProjects(projectPage.items);
        setMembers(team);
        if (!issue) {
          setProjectId((current) => {
            if (current) return current;
            const preferred =
              projectPage.items.find((item) => String(item.id) === String(defaultProjectId)) ?? projectPage.items[0];
            return preferred ? String(preferred.id) : '';
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          toast.error(getErrorMessage(error, 'Could not load projects and team members.'));
        }
      })
      .finally(() => {
        if (!cancelled) setOptionsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // The form is re-initialised only when the modal opens or the edited issue changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, issue?.id]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    const nextErrors: FieldErrors = {};
    if (title.trim().length < 3) nextErrors.title = 'Use at least 3 characters for the title.';
    if (!isEdit && !projectId) nextErrors.project_id = 'Choose a project for this issue.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSaving(true);
    try {
      const common = {
        title: title.trim(),
        description: description.trim(),
        type,
        priority,
        status,
        assignee_id: assigneeId ? Number(assigneeId) : null,
        due_date: dueDate || null,
      };
      const saved = issue
        ? await issuesApi.update(issue.id, common)
        : await issuesApi.create({ ...common, project_id: Number(projectId) });
      toast.success(`Issue ${saved.key} ${isEdit ? 'updated' : 'created'}.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not save the issue. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      eyebrow={issue ? `${issue.key} · ${issue.project.key}` : 'New work item'}
      title={issue ? 'Edit issue' : 'Create issue'}
      description={
        issue
          ? 'Update details, ownership or workflow state. Every change is recorded in the activity timeline.'
          : 'Describe the work clearly so the team can triage and pick it up.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="issue-form" loading={saving}>
            {issue ? 'Save changes' : 'Create issue'}
          </Button>
        </>
      }
    >
      <form id="issue-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {apiError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        <div>
          <label htmlFor="issue-title" className="field-label">
            Title
          </label>
          <input
            id="issue-title"
            type="text"
            value={title}
            onChange={(event) => {
              setTitle(event.target.value);
              if (errors.title) setErrors((current) => ({ ...current, title: undefined }));
            }}
            placeholder="Short, specific summary of the work"
            maxLength={200}
            className={cn('field-input', errors.title && 'border-rose-400/60 focus:border-rose-400 focus:ring-rose-400/20')}
            aria-invalid={Boolean(errors.title)}
            disabled={saving}
            autoFocus
          />
          {errors.title && <p className="mt-1.5 text-xs text-rose-300">{errors.title}</p>}
        </div>

        <div>
          <label htmlFor="issue-description" className="field-label">
            Description
          </label>
          <textarea
            id="issue-description"
            rows={4}
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            placeholder="Add context, acceptance criteria, reproduction steps or links…"
            maxLength={8000}
            className="field-input resize-y leading-relaxed"
            disabled={saving}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="issue-project" className="field-label">
              Project
            </label>
            <select
              id="issue-project"
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                if (errors.project_id) setErrors((current) => ({ ...current, project_id: undefined }));
              }}
              className={cn('field-input', errors.project_id && 'border-rose-400/60')}
              disabled={isEdit || saving || optionsLoading}
              aria-invalid={Boolean(errors.project_id)}
            >
              <option value="">{optionsLoading ? 'Loading projects…' : 'Select a project'}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
            {errors.project_id && <p className="mt-1.5 text-xs text-rose-300">{errors.project_id}</p>}
            {isEdit && <p className="mt-1.5 text-[11px] text-slate-500">An issue cannot move between projects.</p>}
          </div>

          <div>
            <label htmlFor="issue-assignee" className="field-label">
              Assignee
            </label>
            <select
              id="issue-assignee"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              className="field-input"
              disabled={saving || optionsLoading}
            >
              <option value="">Unassigned</option>
              {members.map((member) => (
                <option key={member.user_id} value={member.user_id}>
                  {member.full_name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="issue-type" className="field-label">
              Type
            </label>
            <select
              id="issue-type"
              value={type}
              onChange={(event) => setType(event.target.value as IssueType)}
              className="field-input"
              disabled={saving}
            >
              {ISSUE_TYPES.map((value) => (
                <option key={value} value={value}>
                  {ISSUE_TYPE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="issue-priority" className="field-label">
              Priority
            </label>
            <select
              id="issue-priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as IssuePriority)}
              className="field-input"
              disabled={saving}
            >
              {ISSUE_PRIORITIES.map((value) => (
                <option key={value} value={value}>
                  {ISSUE_PRIORITY_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="issue-status" className="field-label">
              Status
            </label>
            <select
              id="issue-status"
              value={status}
              onChange={(event) => setStatus(event.target.value as IssueStatus)}
              className="field-input"
              disabled={saving}
            >
              {ISSUE_STATUSES.map((value) => (
                <option key={value} value={value}>
                  {ISSUE_STATUS_LABELS[value]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="issue-due-date" className="field-label">
              Due date
            </label>
            <input
              id="issue-due-date"
              type="date"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              className="field-input"
              disabled={saving}
            />
          </div>
        </div>
      </form>
    </Modal>
  );
}
