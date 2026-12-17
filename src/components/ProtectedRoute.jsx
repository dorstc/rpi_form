import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { loading, isAuthenticated, role } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#faf8f4] text-slate-700">
        <Loader2 className="h-8 w-8 animate-spin text-maroon-800 mb-3" />
        <p className="text-sm font-medium tracking-wide text-slate-600">
          Verifying credentials &amp; role access...
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  if (allowedRoles && !allowedRoles.includes(role)) {
    return <Navigate to={getHomeRouteForRole(role)} replace />;
  }

  return children;
}
