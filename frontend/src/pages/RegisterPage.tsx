import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Building2, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { cn } from '../utils/format';

interface FieldErrors {
  full_name?: string;
  organization_name?: string;
  email?: string;
  password?: string;
  confirm_password?: string;
}

export function RegisterPage() {
  const { register } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const clearError = (field: keyof FieldErrors) => {
    if (errors[field]) setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (fullName.trim().length < 2) next.full_name = 'Enter your full name (at least 2 characters).';
    if (organizationName.trim() && organizationName.trim().length < 2) {
      next.organization_name = 'Organization name must contain at least 2 characters.';
    }
    if (!email.trim()) next.email = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (password.length < 8) next.password = 'Use at least 8 characters for your password.';
    if (confirmPassword !== password) next.confirm_password = 'Passwords do not match.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      const user = await register({
        full_name: fullName.trim(),
        email: email.trim(),
        password,
        organization_name: organizationName.trim() || undefined,
      });
      toast.success(`Workspace ready. Welcome to DevTrack, ${user.full_name.split(' ')[0]}.`);
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not create your workspace. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      eyebrow="Get started"
      title="Create your engineering workspace"
      subtitle="Set up a private workspace for your team. You will be its first admin and can invite the rest of the team next."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="font-medium text-electric-400 transition hover:text-electric-300">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-name" className="field-label">
              Full name
            </label>
            <div className="relative">
              <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                id="register-name"
                type="text"
                autoComplete="name"
                value={fullName}
                onChange={(event) => {
                  setFullName(event.target.value);
                  clearError('full_name');
                }}
                placeholder="Alex Morgan"
                className={cn('field-input pl-10', errors.full_name && 'border-rose-400/60')}
                aria-invalid={Boolean(errors.full_name)}
                disabled={submitting}
              />
            </div>
            {errors.full_name && <p className="mt-1.5 text-xs text-rose-300">{errors.full_name}</p>}
          </div>

          <div>
            <label htmlFor="register-org" className="field-label">
              Organization <span className="normal-case tracking-normal text-slate-500">(optional)</span>
            </label>
            <div className="relative">
              <Building2 className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                id="register-org"
                type="text"
                autoComplete="organization"
                value={organizationName}
                onChange={(event) => {
                  setOrganizationName(event.target.value);
                  clearError('organization_name');
                }}
                placeholder="Acme Engineering"
                className={cn('field-input pl-10', errors.organization_name && 'border-rose-400/60')}
                aria-invalid={Boolean(errors.organization_name)}
                disabled={submitting}
              />
            </div>
            {errors.organization_name && <p className="mt-1.5 text-xs text-rose-300">{errors.organization_name}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="register-email" className="field-label">
            Work email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              id="register-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                clearError('email');
              }}
              placeholder="alex@company.com"
              className={cn('field-input pl-10', errors.email && 'border-rose-400/60')}
              aria-invalid={Boolean(errors.email)}
              disabled={submitting}
            />
          </div>
          {errors.email && <p className="mt-1.5 text-xs text-rose-300">{errors.email}</p>}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="register-password" className="field-label">
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                id="register-password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value);
                  clearError('password');
                }}
                placeholder="At least 8 characters"
                className={cn('field-input pl-10 pr-10', errors.password && 'border-rose-400/60')}
                aria-invalid={Boolean(errors.password)}
                disabled={submitting}
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-500 transition hover:text-slate-200"
                aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                tabIndex={-1}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="mt-1.5 text-xs text-rose-300">{errors.password}</p>}
          </div>

          <div>
            <label htmlFor="register-confirm" className="field-label">
              Confirm password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                id="register-confirm"
                type={showPassword ? 'text' : 'password'}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => {
                  setConfirmPassword(event.target.value);
                  clearError('confirm_password');
                }}
                placeholder="Repeat password"
                className={cn('field-input pl-10', errors.confirm_password && 'border-rose-400/60')}
                aria-invalid={Boolean(errors.confirm_password)}
                disabled={submitting}
              />
            </div>
            {errors.confirm_password && <p className="mt-1.5 text-xs text-rose-300">{errors.confirm_password}</p>}
          </div>
        </div>

        <p className="text-xs leading-relaxed text-slate-500">
          Your workspace starts with you as admin. You can add project managers and developers from the Team page.
        </p>

        <Button type="submit" size="lg" className="w-full" loading={submitting} rightIcon={<ArrowRight className="h-4 w-4" />}>
          Create workspace
        </Button>
      </form>
    </AuthLayout>
  );
}
