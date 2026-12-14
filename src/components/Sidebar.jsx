import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass, Search, LayoutDashboard, ClipboardList, Bell, ChevronDown, ChevronLeft, ChevronRight,
  Settings, Building2, Sparkles, LogOut, Plus,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';
import { cn } from '../lib/cn.js';
import { useNavModel } from './TopNav.jsx';

// Computer screens: a light menu on the left (Sidebar) and a quiet bar along the top
// (DesktopHeader) with a centred search (Ctrl K), New Query, notifications and the user menu.
// Phones keep the top bar in TopNav.jsx. Same groups and pages as there, from useNavModel().

const FOLD_KEY = 'tcrm_sidebar_folded';

export default function Sidebar() {
  const { organization, user, logout } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { visible, matchGroup, showTasks } = useNavModel();

  const [folded, setFolded] = useState(() => {
    try { return localStorage.getItem(FOLD_KEY) === '1'; } catch { return false; }
  });
  const fold = (v) => {
    setFolded(v);
    try { localStorage.setItem(FOLD_KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
  };

  // Open groups: the one holding the current page opens by itself.
  const [open, setOpen] = useState(() => new Set());
  useEffect(() => {
    const g = visible.find(matchGroup);
    if (g) setOpen((s) => (s.has(g.label) ? s : new Set(s).add(g.label)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);
  const toggle = (label) => setOpen((s) => {
    const n = new Set(s);
    if (n.has(label)) n.delete(label); else n.add(label);
    return n;
  });

  // "Workspace" section can be folded away like the reference design.
  const [wsOpen, setWsOpen] = useState(true);

  const item = (active) => cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-[14.5px] transition-colors',
    folded && 'justify-center px-0',
    active ? 'bg-brand-50 font-medium text-brand-600' : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
  );

  const handleLogout = async () => { await logout(); navigate('/login'); };
  const orgName = organization?.name || 'Trip CRM';

  return (
    <aside
      className={cn(
        'sticky top-0 z-40 hidden h-screen shrink-0 flex-col bg-surface text-slate-700 transition-[width] duration-200 lg:flex print:hidden',
        folded ? 'w-[76px]' : 'w-[260px]'
      )}
    >
      {/* Brand */}
      <div className={cn('flex h-[72px] shrink-0 items-center px-6', folded && 'justify-center px-0')}>
        <Link to="/" title={orgName} className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm shadow-brand-500/30">
            <Compass size={19} strokeWidth={2.2} />
          </span>
          {!folded && (
            <span className="min-w-0">
              <span className="block truncate text-[17px] font-semibold leading-tight tracking-tight text-slate-900">{orgName}</span>
              <span className="block text-[12px] leading-tight text-slate-500">by <span className="font-semibold text-brand-500">Travel CRM</span></span>
            </span>
          )}
        </Link>
      </div>

      {/* Fold / unfold: round arrow on the menu's right edge, half way down */}
      <button
        type="button"
        onClick={() => fold(!folded)}
        title={folded ? 'Expand menu' : 'Collapse menu'}
        className="absolute -right-3 top-1/2 z-40 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-brand-300 hover:text-brand-600"
      >
        {folded ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
      </button>

      {/* Menu */}
      <nav className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4 pt-3">
        {!folded && (
          <button
            type="button"
            onClick={() => setWsOpen((v) => !v)}
            className="mb-2 flex w-full items-center justify-between px-3 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-slate-500 hover:text-slate-700"
          >
            Workspace
            <ChevronDown size={15} className={cn('transition-transform', !wsOpen && '-rotate-90')} />
          </button>
        )}

        {(wsOpen || folded) && (
          <div className="space-y-0.5">
            <NavLink to="/" end title="Dashboard" className={({ isActive }) => item(isActive)}>
              <LayoutDashboard size={18} strokeWidth={1.8} className="shrink-0" />
              {!folded && 'Dashboard'}
            </NavLink>
            {showTasks && (
              <NavLink to="/tasks" title="Tasks" className={({ isActive }) => item(isActive)}>
                <ClipboardList size={18} strokeWidth={1.8} className="shrink-0" />
                {!folded && 'Tasks'}
              </NavLink>
            )}

            {visible.map((g) => {
              const Icon = g.icon;
              const here = matchGroup(g);
              const isOpen = open.has(g.label);
              if (folded) {
                return (
                  <Link key={g.label} to={g.items[0].to} title={g.label} className={item(here)}>
                    <Icon size={18} strokeWidth={1.8} />
                  </Link>
                );
              }
              return (
                <div key={g.label}>
                  <button
                    type="button"
                    onClick={() => toggle(g.label)}
                    className={cn(item(false), 'w-full', here && 'font-medium text-slate-900')}
                  >
                    <Icon size={18} strokeWidth={1.8} className={cn('shrink-0', here && 'text-brand-500')} />
                    <span className="flex-1 text-left">{g.label}</span>
                    <ChevronDown size={15} className={cn('text-slate-400 transition-transform', isOpen && 'rotate-180')} />
                  </button>
                  {isOpen && (
                    <div className="mb-1 ml-[21px] mt-0.5 space-y-0.5 border-l border-slate-200 pl-3">
                      {g.items.map((it) => (
                        <NavLink
                          key={it.to}
                          to={it.to}
                          end={it.to === '/trips'}
                          className={({ isActive }) => cn(
                            'block rounded-md px-3 py-1.5 text-[13.5px] transition-colors',
                            isActive ? 'bg-brand-50 font-medium text-brand-600' : 'text-slate-600 hover:bg-slate-100/80 hover:text-slate-900'
                          )}
                        >
                          {it.label}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </nav>

      {/* Signed-in user */}
      <div className={cn('shrink-0 border-t border-slate-200/80 px-6 py-4', folded && 'px-0 text-center')}>
        {folded ? (
          <button type="button" onClick={handleLogout} title="Log out" className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600">
            <LogOut size={17} />
          </button>
        ) : (
          <div className="flex items-end justify-between gap-3">
            <div className="min-w-0">
              <p className="truncate text-[14.5px] font-semibold text-slate-900">{user?.name}</p>
              <p className="text-[13px] capitalize text-slate-500">{user?.role}</p>
            </div>
            <button type="button" onClick={handleLogout} className="shrink-0 text-[14px] font-medium text-brand-600 underline decoration-brand-300 underline-offset-4 hover:text-brand-700">
              Log out
            </button>
          </div>
        )}
      </div>
    </aside>
  );
}

// Quiet bar across the top of the content on computer screens.
export function DesktopHeader() {
  const { user, hasRole, logout, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { unreadCount } = useNavModel();

  const [term, setTerm] = useState('');
  const inputRef = useRef(null);
  const submit = (e) => {
    e.preventDefault();
    if (!term.trim()) return;
    navigate(`/trips?status=all&q=${encodeURIComponent(term.trim())}`);
  };
  // Ctrl K / Cmd K jumps to the search box.
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const [profileOpen, setProfileOpen] = useState(false);
  const handleLogout = async () => { setProfileOpen(false); await logout(); navigate('/login'); };
  const initials = (user?.name || 'U').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <header className="sticky top-0 z-30 hidden h-[72px] shrink-0 items-center gap-3 bg-surface/95 px-4 backdrop-blur lg:flex print:hidden">
      <div className="flex-1" />
      <form onSubmit={submit} className="w-full max-w-[640px]">
        <label className="flex items-center gap-3 rounded-xl border border-slate-300/80 bg-white px-4 py-2.5 transition focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
          <Search size={18} className="shrink-0 text-slate-500" />
          <input
            ref={inputRef}
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search guests, phone, trip ID…"
            className="w-full bg-transparent text-[15px] text-slate-800 outline-none placeholder:text-slate-500"
          />
          <span className="kbd shrink-0">Ctrl K</span>
        </label>
      </form>
      <div className="flex flex-1 items-center justify-end gap-1.5">
        {can('trips.create') && pathname !== '/' && pathname !== '/trips' && (
          <Link to="/trips/new" className="btn-primary mr-1 whitespace-nowrap">
            <Plus size={15} /> New Query
          </Link>
        )}

        <Link to="/notifications" title="Notifications" className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-600 transition hover:bg-slate-200/60 hover:text-slate-900">
          <Bell size={20} strokeWidth={1.8} />
          {unreadCount > 0 && (
            <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-500 px-1 text-[10px] font-bold text-white ring-2 ring-surface">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </Link>

        <div className="relative">
          <button
            type="button"
            onClick={() => setProfileOpen((v) => !v)}
            title={user?.name}
            className="flex items-center gap-1 rounded-lg p-1 transition hover:bg-slate-200/60"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-[12px] font-bold text-brand-700">
              {initials}
            </span>
            <ChevronDown size={14} className="text-slate-400" />
          </button>
          {profileOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setProfileOpen(false)} aria-hidden="true" />
              <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-slate-700 shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3">
                  <p className="truncate text-[13px] font-semibold text-slate-900">{user?.name}</p>
                  <p className="truncate text-[12px] text-slate-500">{user?.email}</p>
                </div>
                <Link to="/settings/profile" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-slate-50">
                  <Settings size={15} className="text-slate-400" /> My Profile
                </Link>
                {hasRole('admin', 'manager') && (
                  <Link to="/settings/organization" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-[13px] hover:bg-slate-50">
                    <Building2 size={15} className="text-slate-400" /> Organization
                  </Link>
                )}
                <Link to="/whats-new" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-brand-600 hover:bg-brand-50">
                  <Sparkles size={15} /> What&apos;s New
                </Link>
                <div className="my-1 border-t border-slate-100" />
                <button onClick={handleLogout} className="flex w-full items-center gap-2.5 px-4 py-2 text-[13px] text-red-600 hover:bg-red-50">
                  <LogOut size={15} /> Sign Out
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
