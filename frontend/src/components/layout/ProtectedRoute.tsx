import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Layers } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Spinner } from '../ui/States';

function SessionLoader() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-electric-500 to-violet-500 shadow-glow">
        <Layers className="h-5 w-5 text-white" aria-hidden="true" />
      </div>
      <div className="flex items-center gap-2 text-sm text-slate-400">
        <Spinner className="h-4 w-4" />
        Restoring your workspace…
      </div>
    </div>
  );
}

export function ProtectedRoute() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <SessionLoader />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  }
  return <Outlet />;
}

export function PublicOnlyRoute() {
  const { user, loading } = useAuth();
  if (loading) return <SessionLoader />;
  if (user) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}
