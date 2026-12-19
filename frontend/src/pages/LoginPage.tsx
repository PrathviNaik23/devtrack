import { useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { getErrorMessage } from '../services/api';
import { Button } from '../components/ui/Button';
import { cn } from '../utils/format';

const DEMO_EMAIL = 'demo@devtrack.dev';
const DEMO_PASSWORD = 'Demo123!';

interface FieldErrors {
  email?: string;
  password?: string;
}

export function LoginPage() {
  const { login } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [apiError, setApiError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const from = (location.state as { from?: string } | null)?.from;
  const destination = from && from !== '/login' && from !== '/register' ? from : '/dashboard';

  const validate = (): boolean => {
    const next: FieldErrors = {};
    if (!email.trim()) next.email = 'Enter your email address.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) next.email = 'Enter a valid email address.';
    if (!password) next.password = 'Enter your password.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const signIn = async (loginEmail: string, loginPassword: string) => {
    const user = await login({ email: loginEmail, password: loginPassword });
    toast.success(`Welcome back, ${user.full_name.split(' ')[0]}.`);
    navigate(destination, { replace: true });
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setApiError('');
    if (!validate()) return;
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch (error) {
      setApiError(getErrorMessage(error, 'Could not sign you in. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async () => {
    setApiError('');
    setErrors({});
    setEmail(DEMO_EMAIL);
    setPassword(DEMO_PASSWORD);
    setDemoLoading(true);
    try {
      await signIn(DEMO_EMAIL, DEMO_PASSWORD);
    } catch (error) {
      setApiError(
        getErrorMessage(error, 'The demo workspace is not available. Run the seed script and try again.'),
      );
    } finally {
      setDemoLoading(false);
    }
  };

  const busy = submitting || demoLoading;

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your workspace"
      subtitle="Pick up where your team left off. Enter your credentials or open the demo workspace."
      footer={
        <>
          New to DevTrack?{' '}
          <Link to="/register" className="font-medium text-electric-400 transition hover:text-electric-300">
            Create a workspace
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-400/25 bg-rose-400/10 px-3.5 py-3 text-sm text-rose-200"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{apiError}</span>
          </div>
        )}

        <div>
          <label htmlFor="login-email" className="field-label">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (errors.email) setErrors((current) => ({ ...current, email: undefined }));
              }}
              placeholder="you@company.com"
              className={cn('field-input pl-10', errors.email && 'border-rose-400/60 focus:border-rose-400 focus:ring-rose-400/20')}
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? 'login-email-error' : undefined}
              disabled={busy}
            />
          </div>
          {errors.email && (
            <p id="login-email-error" className="mt-1.5 text-xs text-rose-300">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="login-password" className="field-label">
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" aria-hidden="true" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                if (errors.password) setErrors((current) => ({ ...current, password: undefined }));
              }}
              placeholder="Enter your password"
              className={cn('field-input pl-10 pr-11', errors.password && 'border-rose-400/60 focus:border-rose-400 focus:ring-rose-400/20')}
              aria-invalid={Boolean(errors.password)}
              aria-describedby={errors.password ? 'login-password-error' : undefined}
              disabled={busy}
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
          {errors.password && (
            <p id="login-password-error" className="mt-1.5 text-xs text-rose-300">
              {errors.password}
            </p>
          )}
        </div>

        <Button type="submit" size="lg" className="w-full" loading={submitting} disabled={busy} rightIcon={<ArrowRight className="h-4 w-4" />}>
          Sign in
        </Button>
      </form>

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-white/[0.08]" aria-hidden="true" />
        <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">or explore the product</span>
        <span className="h-px flex-1 bg-white/[0.08]" aria-hidden="true" />
      </div>

      <Button type="button" variant="secondary" size="lg" className="w-full" loading={demoLoading} disabled={busy} onClick={handleDemo} leftIcon={<Sparkles className="h-4 w-4 text-violet-300" />}>
        Open the demo workspace
      </Button>
      <p className="mt-3 text-center text-xs leading-relaxed text-slate-500">
        Demo account: <span className="font-mono text-slate-400">demo@devtrack.dev</span> ·{' '}
        <span className="font-mono text-slate-400">Demo123!</span>
      </p>
    </AuthLayout>
  );
}
