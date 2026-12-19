import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle } from 'lucide-react';
import type { Project, Sprint, SprintDetail } from '../../types';
import { projectsApi } from '../../services/projects';
import { sprintsApi } from '../../services/sprints';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { addDaysISO, cn, todayISO } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';

interface SprintFormModalProps {
  open: boolean;
  onClose: () => void;
  sprint?: Sprint | null;
  defaultProjectId?: number | string;
  onSaved: (sprint: SprintDetail) => void;
}

interface FieldErrors {
  name?: string;
  project_id?: string;
  goal?: string;
  dates?: string;
}

export function SprintFormModal({ open, onClose, sprint, defaultProjectId, onSaved }: SprintFormModalProps) {
  const { toast } = useToast();
  const isEdit = Boolean(sprint);

  const [projects, setProjects] = useState<Project[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState('');
  const [goal, setGoal] = useState('');
  const [startDate, setStartDate] = useState(todayISO());
  const [endDate, setEndDate] = useState(addDaysISO(14));
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;

    setName(sprint?.name ?? '');
    setProjectId(sprint ? String(sprint.project.id) : defaultProjectId ? String(defaultProjectId) : '');
    setGoal(sprint?.goal ?? '');
    setStartDate(sprint?.start_date ?? todayISO());
    setEndDate(sprint?.end_date ?? addDaysISO(14));
    setErrors({});
    setApiError('');
    setSaving(false);

    setProjectsLoading(true);
    projectsApi
      .list({ page_size: 100 })
      .then((result) => {
        if (cancelled) return;
        setProjects(result.items);
        if (!sprint) {
          setProjectId((current) => {
            if (current) return current;
            const preferred =
              result.items.find((project) => String(project.id) === String(defaultProjectId)) ?? result.items[0];
            return preferred ? String(preferred.id) : '';
          });
        }
      })
      .catch((error) => {
        if (!cancelled) toast.error(getErrorMessage(error, 'Could not load projects.'));
      })
      .finally(() => {
        if (!cancelled) setProjectsLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, sprint?.id]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    const next: FieldErrors = {};
    if (name.trim().length < 2) next.name = 'Use at least 2 characters for the sprint name.';
    if (!isEdit && !projectId) next.project_id = 'Choose the project this sprint belongs to.';
    if (goal.trim().length > 2000) next.goal = 'Keep the sprint goal under 2000 characters.';
    if (!startDate || !endDate) next.dates = 'Both the start date and end date are required.';
    else if (endDate < startDate) next.dates = 'The end date cannot be before the start date.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const common = {
        name: name.trim(),
        goal: goal.trim(),
        start_date: startDate,
        end_date: endDate,
      };
      const saved = sprint
        ? await sprintsApi.update(sprint.id, common)
        : await sprintsApi.create({ ...common, project_id: Number(projectId) });
      toast.success(`Sprint “${saved.name}” ${isEdit ? 'updated' : 'created'}.`);
      onSaved(saved);
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not save the sprint. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="lg"
      eyebrow={sprint ? `${sprint.project.key} · Sprint settings` : 'New sprint'}
      title={sprint ? 'Edit sprint' : 'Create sprint'}
      description={
        sprint
          ? 'Update the sprint goal or dates. Completed sprints cannot be edited.'
          : 'Give the sprint a clear goal and timebox. Add issues after creating it.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="sprint-form" loading={saving}>
            {sprint ? 'Save changes' : 'Create sprint'}
          </Button>
        </>
      }
    >
      <form id="sprint-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {apiError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-[1fr_220px]">
          <div>
            <label htmlFor="sprint-name" className="field-label">
              Sprint name
            </label>
            <input
              id="sprint-name"
              type="text"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                if (errors.name) setErrors((current) => ({ ...current, name: undefined }));
              }}
              placeholder="Sprint 26 · Search quality"
              maxLength={120}
              className={cn('field-input', errors.name && 'border-rose-400/60')}
              aria-invalid={Boolean(errors.name)}
              disabled={saving}
              autoFocus
            />
            {errors.name && <p className="mt-1.5 text-xs text-rose-300">{errors.name}</p>}
          </div>
          <div>
            <label htmlFor="sprint-project" className="field-label">
              Project
            </label>
            <select
              id="sprint-project"
              value={projectId}
              onChange={(event) => {
                setProjectId(event.target.value);
                if (errors.project_id) setErrors((current) => ({ ...current, project_id: undefined }));
              }}
              className={cn('field-input', errors.project_id && 'border-rose-400/60')}
              disabled={isEdit || saving || projectsLoading}
              aria-invalid={Boolean(errors.project_id)}
            >
              <option value="">{projectsLoading ? 'Loading projects…' : 'Select a project'}</option>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>
                  {project.key} · {project.name}
                </option>
              ))}
            </select>
            {errors.project_id && <p className="mt-1.5 text-xs text-rose-300">{errors.project_id}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="sprint-goal" className="field-label">
            Sprint goal
          </label>
          <textarea
            id="sprint-goal"
            rows={3}
            value={goal}
            onChange={(event) => {
              setGoal(event.target.value);
              if (errors.goal) setErrors((current) => ({ ...current, goal: undefined }));
            }}
            placeholder="What outcome should this sprint deliver?"
            maxLength={2000}
            className="field-input resize-y leading-relaxed"
            disabled={saving}
          />
          <div className="mt-1.5 flex items-center justify-between gap-3">
            {errors.goal ? <p className="text-xs text-rose-300">{errors.goal}</p> : <span />}
            <span className="text-[11px] text-slate-500">{goal.length} / 2000</span>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="sprint-start" className="field-label">
              Start date
            </label>
            <input
              id="sprint-start"
              type="date"
              value={startDate}
              onChange={(event) => {
                setStartDate(event.target.value);
                if (errors.dates) setErrors((current) => ({ ...current, dates: undefined }));
              }}
              className={cn('field-input', errors.dates && 'border-rose-400/60')}
              disabled={saving}
            />
          </div>
          <div>
            <label htmlFor="sprint-end" className="field-label">
              End date
            </label>
            <input
              id="sprint-end"
              type="date"
              value={endDate}
              onChange={(event) => {
                setEndDate(event.target.value);
                if (errors.dates) setErrors((current) => ({ ...current, dates: undefined }));
              }}
              className={cn('field-input', errors.dates && 'border-rose-400/60')}
              disabled={saving}
            />
          </div>
        </div>
        {errors.dates && <p className="-mt-2 text-xs text-rose-300">{errors.dates}</p>}
      </form>
    </Modal>
  );
}
