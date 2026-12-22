import { Suspense, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Bus, Hotel, LayoutDashboard, LogOut, Menu, Store, UserCog, X } from 'lucide-react';
import { PageLoading } from '../components/PageLoading.jsx';
import { useSupplierAuth } from '../store/SupplierAuthContext.jsx';

const linkCls = ({ isActive }) =>
  `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
    isActive ? 'bg-white/15 text-white' : 'text-white/70 hover:bg-white/10 hover:text-white'
  }`;

// Chrome for the Supplier Marketplace area — its own small menu, apart from the CRM and the
// owner panel.
export default function SupplierLayout() {
  const { supplier, logout, isHotel } = useSupplierAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const links = [
    { to: '/supplier/dashboard', label: 'Dashboard', icon: LayoutDashboard },
    isHotel
      ? { to: '/supplier/hotels', label: 'My Hotels', icon: Hotel }
      : { to: '/supplier/vehicles', label: 'My Vehicles', icon: Bus },
    { to: '/supplier/profile', label: 'Profile & Bank', icon: UserCog },
  ];

  const handleLogout = () => {
    logout();
    navigate('/supplier/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <header className="bg-teal-900">
        <div className="mx-auto flex h-14 w-full max-w-[1400px] items-center gap-4 px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-2 text-white">
            <Store size={20} className="shrink-0 text-teal-300" />
            <span className="truncate text-sm font-bold">{supplier?.businessName || 'Supplier'}</span>
          </div>
          <nav className="hidden items-center gap-1 md:flex">
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkCls}><Icon size={15} /> {label}</NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-xs text-white/60 lg:block">{supplier?.email}</span>
            <button onClick={handleLogout} className="hidden items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-white/70 transition hover:bg-white/10 hover:text-white md:flex">
              <LogOut size={15} /> Logout
            </button>
            <button className="rounded-lg p-1.5 text-white/80 hover:bg-white/10 md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
              {open ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="flex flex-col gap-1 border-t border-white/10 px-4 py-2 md:hidden" onClick={() => setOpen(false)}>
            {links.map(({ to, label, icon: Icon }) => (
              <NavLink key={to} to={to} className={linkCls}><Icon size={15} /> {label}</NavLink>
            ))}
            <button onClick={handleLogout} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-left text-sm font-medium text-white/70 hover:bg-white/10">
              <LogOut size={15} /> Logout
            </button>
          </nav>
        )}
      </header>
      <main className="mx-auto w-full max-w-[1400px] flex-1 px-4 py-6 sm:px-5">
        <Suspense fallback={<PageLoading />}><Outlet /></Suspense>
      </main>
    </div>
  );
}
