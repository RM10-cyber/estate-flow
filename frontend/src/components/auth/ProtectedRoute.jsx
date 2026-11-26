import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { PageLoader } from '../ui/Spinner';
import { loginUrl } from '../../utils/authRedirect';

export const DASHBOARD_PATH = { user: '/dashboard', agent: '/agent', admin: '/admin' };

/* Guards dashboard routes only (browsing routes are never wrapped).
   Guests -> /login?redirect=<here>; a logged-in user with the wrong role -> their own dashboard. */
export default function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) return <div className="site-light min-h-screen"><PageLoader /></div>;
  if (!user) return <Navigate to={loginUrl({ redirect: location.pathname + location.search })} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={DASHBOARD_PATH[user.role] || '/'} replace state={{ denied: true }} />;
  return children;
}
