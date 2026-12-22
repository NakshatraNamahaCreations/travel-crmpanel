import { Suspense } from 'react';
import { PageLoading } from '../components/PageLoading.jsx';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { BarChart3, Building2, CreditCard, Hotel, LogOut, ShieldCheck, Store } from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';

const linkCls = ({ isActive }) =>
  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
  }`;

// Minimal chrome for the platform-owner panel — deliberately separate from the
// tenant AppLayout/TopNav so owner and tenant UIs can't blend together.
export default function OwnerLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  // Go straight to the login page with no remembered page, so whoever signs in next starts
  // from their own home instead of being sent back into the owner panel.
  const handleLogout = async () => {
    await logout();
    navigate('/owner/login', { replace: true });
  };
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="bg-slate-900">
        <div className="mx-auto flex h-14 w-full max-w-[1600px] items-center gap-6 px-5">
          <div className="flex items-center gap-2 text-white">
            <ShieldCheck size={20} className="text-brand-400" />
            <span className="text-sm font-bold">Travel CRM — Owner</span>
          </div>
          <nav className="flex items-center gap-1">
            <NavLink to="/owner/overview" className={linkCls}>
              <BarChart3 size={15} /> Overview
            </NavLink>
            <NavLink to="/owner/companies" className={linkCls}>
              <Building2 size={15} /> Companies
            </NavLink>
            <NavLink to="/owner/plans" className={linkCls}>
              <CreditCard size={15} /> Plans
            </NavLink>
            <NavLink to="/owner/suppliers" className={linkCls}>
              <Store size={15} /> Suppliers
            </NavLink>
            <NavLink to="/owner/marketplace" className={linkCls}>
              <Hotel size={15} /> Hotels &amp; Transport
            </NavLink>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <span className="hidden text-xs text-white/60 sm:block">{user?.email}</span>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white"
            >
              <LogOut size={15} /> Logout
            </button>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-[1600px] flex-1 px-5 py-6">
        <Suspense fallback={<PageLoading />}><Outlet /></Suspense>
      </main>
    </div>
  );
}
