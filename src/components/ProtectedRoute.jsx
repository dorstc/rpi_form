import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { getHomeRouteForRole, useAuth } from '../context/AuthContext';

export default function ProtectedRoute({ allowedRoles, children }) {
  const { loading, isAuthenticated, role } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#FAFAFA] text-slate-600">
        <Loader2 className="h-6 w-6 animate-spin text-navy-800 mb-2.5" />
        <p className="text-xs font-medium">Verifying access…</p>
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
