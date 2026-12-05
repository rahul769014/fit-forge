import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { CardSkeleton } from '../ui/Skeleton.jsx';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { user, isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center p-lg">
        <div className="max-w-lg w-full">
          <CardSkeleton rows={3} />
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: location.pathname + location.search,
          authNotice: 'Please log in to access this page.',
        }}
      />
    );
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    const fallbackPath = user.role === 'staff' ? '/staff/verify' : '/dashboard';
    return <Navigate to={fallbackPath} replace />;
  }

  return children;
}
