import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Eye, EyeOff, Lock, Mail, User as UserIcon } from 'lucide-react';
import type { Role, TeamMember } from '../../types';
import { teamApi } from '../../services/team';
import { getErrorMessage } from '../../services/api';
import { useToast } from '../../context/ToastContext';
import { ROLES, ROLE_LABELS, cn } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Avatar } from '../ui/Avatar';
import { RoleBadge } from '../ui/Badge';

interface MemberFormModalProps {
  open: boolean;
  onClose: () => void;
  member?: TeamMember | null;
  onSaved: (member: TeamMember) => void;
}

interface FieldErrors {
  full_name?: string;
  email?: string;
  password?: string;
  job_title?: string;
}

const ROLE_HINTS: Record<Role, string> = {
  admin: 'Full access: projects, sprints, issues, team management, roles and project deletion.',
  project_manager: 'Can create and manage projects, sprints and all issues. Cannot manage team access.',
  developer: 'Can create and edit issues, assign work and move cards. Cannot manage projects or sprints.',
};

export function MemberFormModal({ open, onClose, member, onSaved }: MemberFormModalProps) {
  const { toast } = useToast();
  const isEdit = Boolean(member);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<Role>('developer');
  const [jobTitle, setJobTitle] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setFullName(member?.full_name ?? '');
    setEmail(member?.email ?? '');
    setPassword('');
    setShowPassword(false);
    setRole(member?.role ?? 'developer');
    setJobTitle(member?.job_title ?? '');
    setErrors({});
    setApiError('');
    setSaving(false);
  }, [open, member?.id]);

  const handleClose = () => {
    if (!saving) onClose();
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    const next: FieldErrors = {};
    if (!isEdit) {
      if (fullName.trim().length < 2) next.full_name = 'Enter the member’s full name.';
      if (!email.trim()) next.email = 'Enter an email address.';
      else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
      if (password.length < 8) next.password = 'Set an initial password of at least 8 characters.';
    }
    if (jobTitle.trim().length > 100) next.job_title = 'Keep the job title under 100 characters.';
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    setSaving(true);
    try {
      const saved = member
        ? await teamApi.update(member.id, { role, job_title: jobTitle.trim() || null })
        : await teamApi.add({
            full_name: fullName.trim(),
            email: email.trim(),
            password,
            role,
            job_title: jobTitle.trim() || undefined,
          });
      toast.success(
        member
          ? `${saved.full_name}'s access was updated.`
          : `${saved.full_name} was added to the team as ${ROLE_LABELS[saved.role]}.`,
      );
      onSaved(saved);
      onClose();
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not save the team member. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={handleClose}
      size="md"
      eyebrow={member ? 'Team access' : 'Invite a teammate'}
      title={member ? 'Edit member access' : 'Add team member'}
      description={
        member
          ? 'Change the workspace role or job title. Changes apply immediately.'
          : 'Create a DevTrack account and add the person to this workspace. Share the initial password securely.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={handleClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="member-form" loading={saving}>
            {member ? 'Save changes' : 'Add member'}
          </Button>
        </>
      }
    >
      <form id="member-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        {member ? (
          <div className="flex items-center gap-3 rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
            <Avatar user={{ full_name: member.full_name, avatar_color: member.avatar_color }} size="md" />
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-slate-100">{member.full_name}</p>
              <p className="truncate text-xs text-slate-500">{member.email}</p>
            </div>
          </div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="member-name" className="field-label">
                  Full name
                </label>
                <div className="relative">
                  <UserIcon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input
                    id="member-name"
                    type="text"
                    value={fullName}
                    onChange={(event) => {
                      setFullName(event.target.value);
                      if (errors.full_name) setErrors((current) => ({ ...current, full_name: undefined }));
                    }}
                    placeholder="Jordan Lee"
                    className={cn('field-input pl-10', errors.full_name && 'border-rose-400/60')}
                    aria-invalid={Boolean(errors.full_name)}
                    disabled={saving}
                    autoFocus
                  />
                </div>
                {errors.full_name && <p className="mt-1.5 text-xs text-rose-300">{errors.full_name}</p>}
              </div>
              <div>
                <label htmlFor="member-email" className="field-label">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                  <input
                    id="member-email"
                    type="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
                    }}
                    placeholder="jordan@company.com"
                    className={cn('field-input pl-10', errors.email && 'border-rose-400/60')}
                    aria-invalid={Boolean(errors.email)}
                    disabled={saving}
                  />
                </div>
                {errors.email && <p className="mt-1.5 text-xs text-rose-300">{errors.email}</p>}
              </div>
            </div>

            <div>
              <label htmlFor="member-password" className="field-label">
                Initial password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
                <input
                  id="member-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
                  }}
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                  className={cn('field-input pl-10 pr-11', errors.password && 'border-rose-400/60')}
                  aria-invalid={Boolean(errors.password)}
                  disabled={saving}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition hover:text-slate-200"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              {errors.password && <p className="mt-1.5 text-xs text-rose-300">{errors.password}</p>}
            </div>
          </>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="member-role" className="field-label">
              Workspace role
            </label>
            <select
              id="member-role"
              value={role}
              onChange={(event) => setRole(event.target.value as Role)}
              className="field-input"
              disabled={saving}
            >
              {ROLES.map((value) => (
                <option key={value} value={value}>
                  {ROLE_LABELS[value]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="member-title" className="field-label">
              Job title <span className="normal-case tracking-normal text-slate-500">(optional)</span>
            </label>
            <input
              id="member-title"
              type="text"
              value={jobTitle}
              onChange={(event) => {
                setJobTitle(event.target.value);
                if (errors.job_title) setErrors((current) => ({ ...current, job_title: undefined }));
              }}
              placeholder="Senior Backend Engineer"
              maxLength={100}
              className={cn('field-input', errors.job_title && 'border-rose-400/60')}
              disabled={saving}
            />
            {errors.job_title && <p className="mt-1.5 text-xs text-rose-300">{errors.job_title}</p>}
          </div>
        </div>

        <div className="rounded-xl border border-white/[0.07] bg-white/[0.03] p-3.5">
          <div className="flex items-center gap-2">
            <RoleBadge role={role} />
            <span className="text-[11px] font-medium uppercase tracking-[0.1em] text-slate-500">Permissions</span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-400">{ROLE_HINTS[role]}</p>
        </div>
      </form>
    </Modal>
  );
}
