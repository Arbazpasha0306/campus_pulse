import { Link, Navigate, useLocation } from 'react-router-dom';
import { ArrowLeft, ShieldAlert } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import Badge from './Badge';
import Button from './Button';
import { Card } from './Card';
import LoadingSpinner from './LoadingSpinner';

export default function ProtectedRoute({ children, roles = null }) {
  const { isAuthenticated, user, isLoading, hasRole } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <LoadingSpinner label="Verifying your session..." fullScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (roles && !hasRole(roles)) {
    return (
      <div className="mx-auto max-w-lg py-12">
        <Card className="text-center" padding="p-8">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-slate-900">Access Restricted</h1>
          <p className="mt-2 text-sm text-slate-600">
            Your current role does not have permission to open this workspace.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs text-slate-500">
            <span>Your role:</span>
            <Badge variant={user?.role}>{user?.role}</Badge>
            <span>Required:</span>
            {roles.map((r) => (
              <Badge key={r} variant={r}>
                {r}
              </Badge>
            ))}
          </div>
          <div className="mt-6 flex justify-center gap-3">
            <Link to="/">
              <Button variant="primary" size="sm">
                <ArrowLeft className="h-4 w-4" />
                Back to Dashboard
              </Button>
            </Link>
            <Link to="/profile">
              <Button variant="secondary" size="sm">
                View Profile
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  return children;
}
