import { Navigate, useLocation, Link } from 'react-router-dom';
import { useAuth } from '../store/AuthContext.jsx';
import { loginPathFor, isOwnerArea } from '../api/client.js';
import { pageForPath } from '../lib/permissions.js';

// roles: who may always open the page. perms: anyone else holding one of these permission keys
// (ticked in Users & Roles) may open it too.
export default function ProtectedRoute({ children, roles, perms, redirectOwner = false }) {
  const { isAuthenticated, loading, hasRole, canAny, can, user, logout } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center text-gray-500">
        Loading…
      </div>
    );
  }

  // Back to the sign-in page for the area being entered, so an owner URL asks for the owner
  // login rather than the tenant one.
  if (!isAuthenticated) {
    return <Navigate to={loginPathFor(location.pathname)} state={{ from: location }} replace />;
  }

  // The platform owner never uses the tenant app — send them to their panel.
  if (redirectOwner && user?.role === 'owner') {
    return <Navigate to="/owner/companies" replace />;
  }

  // Reaching this with the wrong account used to be a dead end: a bare line of text, no way
  // back and no clue which of the two logins the tab was holding. It now names the account and
  // offers both ways out — the home this account does have, and signing in as another.
  // A page's "View" tick (Users & Roles) opens it too. When it is unticked the layout shows
  // the locked message instead, so nothing more is needed here.
  const page = user?.pagePerms && user.role !== 'owner' ? pageForPath(location.pathname) : null;
  const permitted = (perms?.length && user?.permissions && user.role !== 'owner' && canAny(...perms))
    || (page && can(page.key));
  if (roles && !hasRole(...roles) && !permitted) {
    const ownerArea = isOwnerArea(location.pathname);
    const home = user?.role === 'owner' ? '/owner/companies' : '/';
    return (
      <div className="flex h-[60vh] flex-col items-center justify-center px-6 text-center">
        <p className="text-lg font-semibold text-gray-800">Access denied</p>
        <p className="mt-1 max-w-md text-sm text-gray-500">
          {user?.email
            ? <>You are signed in as <b className="text-gray-700">{user.email}</b>, which cannot open this page.</>
            : <>This account cannot open this page.</>}
          {ownerArea && user?.role !== 'owner'
            ? ' The owner panel needs the platform owner account.'
            : ''}
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
          <Link to={home} className="btn-secondary text-sm">Back to my home</Link>
          <button
            type="button"
            className="btn-primary text-sm"
            onClick={async () => {
              await logout();
              window.location.assign(loginPathFor(location.pathname));
            }}
          >
            Sign in as someone else
          </button>
        </div>
      </div>
    );
  }

  return children;
}
