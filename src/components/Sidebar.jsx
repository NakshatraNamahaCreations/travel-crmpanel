import { useEffect, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Compass, Search, Home, ClipboardList, Bell, ChevronDown, ChevronLeft, ChevronRight,
  Settings, Building2, Sparkles, LogOut, Plus,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';
import { cn } from '../lib/cn.js';
import { useNavModel } from './TopNav.jsx';

// Computer screens: a dark menu on the left (Sidebar) and a white bar along the top
// (DesktopHeader) with the page name, search, New Query, notifications and the user menu.
// Phones keep the top bar in TopNav.jsx. Same groups and pages as there, from useNavModel().

const FOLD_KEY = 'tcrm_sidebar_folded';

export default function Sidebar() {
  const { organization } = useAuth();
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

  const topLink = ({ isActive }) => cn(
    'relative flex items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
    folded && 'justify-center px-0',
    isActive
      ? 'bg-gradient-to-r from-gold-500/20 to-white/[0.04] text-white before:absolute before:left-0 before:top-1/2 before:h-5 before:w-[3px] before:-translate-y-1/2 before:rounded-r-full before:bg-gold-400'
      : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
  );

  return (
    <aside
      className={cn(
        'sticky top-0 z-40 hidden h-screen shrink-0 flex-col border-r border-gold-500/15 bg-gradient-to-b from-[#0b1a33] via-[#0d1f3d] to-[#0a1730] text-slate-300 transition-[width] duration-200 lg:flex print:hidden',
        folded ? 'w-[72px]' : 'w-[248px]'
      )}
    >
      {/* Brand */}
      <div className={cn('flex h-16 shrink-0 items-center gap-3 border-b border-gold-500/15 px-5', folded && 'justify-center px-0')}>
        <Link to="/" title={organization?.name || 'Trip CRM'} className="flex min-w-0 items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gold shadow-lg shadow-black/40 ring-1 ring-gold-200/40">
            <Compass size={19} className="text-white" />
          </span>
          {!folded && (
            <span className="min-w-0">
              <span className="block truncate font-display text-[16px] font-semibold leading-tight text-white">{organization?.name || 'Trip CRM'}</span>
              <span className="block text-[10px] font-semibold uppercase tracking-[0.22em] text-gold-400/90">Travel CRM</span>
            </span>
          )}
        </Link>
      </div>
      {/* Fold / unfold: round arrow on the menu's right edge, half way down */}
      <button
        type="button"
        onClick={() => fold(!folded)}
        title={folded ? 'Expand menu' : 'Collapse menu'}
        className="absolute -right-3.5 top-1/2 z-40 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full border border-gold-400/70 bg-brand-900 text-gold-300 shadow-lg shadow-black/30 transition hover:scale-110 hover:bg-gold-500 hover:text-white"
      >
        {folded ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
      </button>

      {/* Menu */}
      <nav className="no-scrollbar flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
        {!folded && <p className="px-3 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-500/60">Overview</p>}
        <NavLink to="/" end title="Dashboard" className={topLink}>
          <Home size={18} className="shrink-0" />
          {!folded && 'Dashboard'}
        </NavLink>
        {showTasks && (
          <NavLink to="/tasks" title="Tasks" className={topLink}>
            <ClipboardList size={18} className="shrink-0" />
            {!folded && 'Tasks'}
          </NavLink>
        )}

        {!folded
          ? <p className="px-3 pb-1.5 pt-5 text-[10px] font-semibold uppercase tracking-[0.2em] text-gold-500/60">Workspace</p>
          : <div className="mx-2 my-3 border-t border-white/10" />}

        {visible.map((g) => {
          const Icon = g.icon;
          const here = matchGroup(g);
          const isOpen = open.has(g.label);
          if (folded) {
            return (
              <Link
                key={g.label}
                to={g.items[0].to}
                title={g.label}
                className={cn('flex h-10 items-center justify-center rounded-lg transition-colors', here ? 'bg-gold-500/20 text-gold-300' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white')}
              >
                <Icon size={18} />
              </Link>
            );
          }
          return (
            <div key={g.label}>
              <button
                type="button"
                onClick={() => toggle(g.label)}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[13.5px] font-medium transition-colors',
                  here ? 'bg-white/[0.06] text-white' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                )}
              >
                <Icon size={18} className={cn('shrink-0', here && 'text-gold-400')} />
                <span className="flex-1 text-left">{g.label}</span>
                <ChevronDown size={15} className={cn('text-slate-500 transition-transform', isOpen && 'rotate-180')} />
              </button>
              {isOpen && (
                <div className="mb-1.5 ml-[20px] mt-1 space-y-0.5 border-l border-white/10 pl-3">
                  {g.items.map((it) => (
                    <NavLink
                      key={it.to}
                      to={it.to}
                      end={it.to === '/trips'}
                      className={({ isActive }) => cn(
                        'relative block rounded-md px-3 py-1.5 text-[13px] transition-colors',
                        isActive
                          ? 'font-semibold text-gold-300 before:absolute before:-left-[13px] before:top-1/2 before:h-4 before:w-[2px] before:-translate-y-1/2 before:rounded-full before:bg-gold-400'
                          : 'text-slate-400 hover:text-white'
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
      </nav>

    </aside>
  );
}

// White bar across the top of the content on computer screens.
export function DesktopHeader() {
  const { user, hasRole, logout, can } = useAuth();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { visible, matchGroup, unreadCount } = useNavModel();

  // Where am I: "Group › Page" from the menu, or the top-level page name.
  const group = visible.find(matchGroup);
  const item = group?.items
    .filter((i) => pathname.startsWith(i.to.split('?')[0]))
    .sort((a, b) => b.to.length - a.to.length)[0];
  const crumbs = group
    ? [group.label, item && item.label !== group.label ? item.label : null].filter(Boolean)
    : [pathname === '/' ? 'Dashboard' : pathname.startsWith('/tasks') ? 'Tasks'
      : pathname.startsWith('/notifications') ? 'Notifications'
      : pathname.startsWith('/settings') ? 'Settings'
      : pathname.startsWith('/whats-new') ? "What's New" : ''].filter(Boolean);

  const [term, setTerm] = useState('');
  const submit = (e) => {
    e.preventDefault();
    if (!term.trim()) return;
    navigate(`/trips?status=all&q=${encodeURIComponent(term.trim())}`);
  };

  const [profileOpen, setProfileOpen] = useState(false);
  const handleLogout = async () => { setProfileOpen(false); await logout(); navigate('/login'); };
  const initials = (user?.name || 'U').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);

  return (
    <header className="sticky top-0 z-30 hidden h-16 shrink-0 items-center gap-4 border-b border-slate-200/80 bg-white/95 px-6 shadow-[0_1px_0_rgba(194,148,52,.08)] backdrop-blur lg:flex print:hidden">
      <div className="flex min-w-0 items-center gap-1.5 text-[13.5px]">
        {crumbs.map((c, i) => (
          <span key={c} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight size={14} className="text-slate-300" />}
            <span className={cn('truncate', i === crumbs.length - 1 ? 'font-semibold text-slate-900' : 'text-slate-500')}>{c}</span>
          </span>
        ))}
      </div>

      <form onSubmit={submit} className="ml-auto w-full max-w-sm">
        <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 transition focus-within:border-gold-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-gold-100">
          <Search size={15} className="shrink-0 text-slate-400" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search guest, phone, trip ID…"
            className="w-full bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
          />
        </label>
      </form>

      {can('trips.create') && pathname !== '/' && pathname !== '/trips' && (
        <Link to="/trips/new" className="btn-gold whitespace-nowrap">
          <Plus size={15} /> New Query
        </Link>
      )}

      <Link to="/notifications" title="Notifications" className="relative flex h-10 w-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-800">
        <Bell size={19} />
        {unreadCount > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Link>

      <div className="relative">
        <button
          type="button"
          onClick={() => setProfileOpen((v) => !v)}
          className="flex items-center gap-2.5 rounded-lg py-1 pl-1 pr-2 transition hover:bg-slate-100"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-800 text-[12px] font-bold text-gold-300 ring-2 ring-gold-400/60">
            {initials}
          </span>
          <span className="hidden text-left xl:block">
            <span className="block max-w-[140px] truncate text-[13px] font-semibold leading-tight text-slate-900">{user?.name}</span>
            <span className="block text-[11px] capitalize leading-tight text-slate-500">{user?.role}</span>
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
              <Link to="/whats-new" onClick={() => setProfileOpen(false)} className="flex items-center gap-2.5 px-4 py-2 text-[13px] text-amber-600 hover:bg-amber-50">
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
    </header>
  );
}
