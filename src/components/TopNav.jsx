import { useState } from 'react';
import { Link, NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  ChevronRight, LogOut, Compass, Settings, Search, Bell, X, Home,
  ClipboardList, Plane, CalendarCheck, Wallet, Briefcase,
  CalendarDays, Banknote, Flower2, Building2, Sparkles, MessageCircle, Megaphone,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../store/AuthContext.jsx';
import { notificationsApi } from '../api/notifications.js';
import { cn } from '../lib/cn.js';
import { moduleForPath } from '../config/modules.js';
import { viewKeyFor } from '../lib/permissions.js';

export const GROUPS = [
  {
    label: 'Trips', icon: Plane, side: 'left', modules: ['trips'], items: [
      { label: 'Trips', to: '/trips' },
      { label: 'Sales Reports', to: '/sales-reports' },
      { label: 'Trip Plan Requests', to: '/trip-plan-requests' },
    ],
  },
  {
    label: 'Leads', icon: Megaphone, side: 'left', modules: ['leads'], items: [
      { label: 'Lead Sources', to: '/leads/sources' },
      { label: 'Auto Assignment', to: '/leads/assignment', roles: ['admin', 'manager'], perms: ['leads.edit', 'leads.assign'] },
      { label: 'Integrations', to: '/leads/integrations', roles: ['admin', 'manager'], perms: ['leads.edit'] },
      { label: 'Tracking Links', to: '/leads/tracking-links' },
      { label: 'UTM Capture', to: '/leads/capture', roles: ['admin', 'manager'], perms: ['leads.edit'] },
      { label: 'Setup', to: '/leads/setup', roles: ['admin', 'manager'], perms: ['leads.edit'] },
    ],
  },
  {
    label: 'Bookings', icon: CalendarCheck, side: 'left', modules: ['bookings'], items: [
      { label: 'All Bookings', to: '/bookings' },
      { label: 'Hotel Bookings', to: '/bookings/hotels' },
      { label: 'Hotel Check-In/Outs', to: '/bookings/hotel-checkins' },
      { label: 'Operational Bookings', to: '/bookings/operational' },
      { label: 'Quote Bookings Diff', to: '/bookings/quote-diff' },
    ],
  },
  {
    label: 'Accounting', icon: Wallet, side: 'left', roles: ['admin', 'manager', 'accounts'], modules: ['accounting'], items: [
      { label: 'Incoming Payments', to: '/accounting/payments', perms: ['payments.create', 'payments.cancel'] },
      { label: 'Outgoing Payments', to: '/accounting/ledger', perms: ['payments.create', 'payments.cancel'] },
      { label: 'Invoices', to: '/accounting/invoices', perms: ['invoices.create', 'invoices.edit', 'invoices.delete'] },
      { label: 'Trip Check In/Out Report', to: '/accounting/trip-check-in-out', perms: ['accounting.create', 'accounting.edit', 'accounting.delete'] },
      { label: 'Accounts', to: '/accounting/accounts', perms: ['accounting.create', 'accounting.edit', 'accounting.delete'] },
      { label: 'Transactions', to: '/accounting/transactions', perms: ['accounting.create', 'accounting.edit', 'accounting.delete'] },
    ],
  },
  {
    label: 'Services', icon: Briefcase, side: 'right', roles: ['admin', 'manager', 'operations'], modules: ['hotels', 'transport', 'activities'], items: [
      { label: 'Hotels', to: '/services/hotels', perms: ['hotels.create', 'hotels.edit', 'hotels.delete'] },
      { label: 'Hotel Prices', to: '/services/hotel-prices', perms: ['hotels.create', 'hotels.edit', 'hotels.delete'] },
      { label: 'Transport', to: '/services/transport', perms: ['transport.create', 'transport.edit', 'transport.delete'] },
      { label: 'Transport Prices', to: '/services/transport-prices', perms: ['transport.create', 'transport.edit', 'transport.delete'] },
      // Supplier Marketplace: live hotels and cabs from approved suppliers, the same for every company.
      { label: 'Marketplace (Hotels & Cabs)', to: '/services/marketplace', perms: ['hotels.create', 'hotels.edit', 'hotels.delete', 'transport.create', 'transport.edit', 'transport.delete'] },
      { label: 'Travel Activities', to: '/services/activities', perms: ['activities.create', 'activities.edit', 'activities.delete'] },
      { label: 'Travel Activity Prices', to: '/services/activity-prices', perms: ['activities.create', 'activities.edit', 'activities.delete'] },
    ],
  },
  {
    label: 'WhatsApp', icon: MessageCircle, side: 'right', roles: ['admin', 'manager'], modules: ['whatsapp'], items: [
      { label: 'Connection', to: '/whatsapp/connection', perms: ['whatsapp.create', 'whatsapp.edit', 'whatsapp.delete'] },
      { label: 'Message Templates', to: '/whatsapp/templates', perms: ['whatsapp.create', 'whatsapp.edit', 'whatsapp.delete'] },
    ],
  },
  {
    label: 'Settings', icon: Settings, side: 'right', roles: ['admin', 'manager'], items: [
      { label: 'Users & Roles', to: '/settings/users', perms: ['users.create', 'users.edit', 'users.delete'] },
      { label: 'Organization Profile', to: '/settings/org-profile', perms: ['settings.edit'] },
      { label: 'Quotation Template', to: '/settings/quotation-template', perms: ['settings.edit'] },
      { label: 'Terms & Policies', to: '/settings/terms-policies', perms: ['settings.edit'] },
      { label: 'Organization & Teams', to: '/settings/organization', perms: ['teams.create', 'teams.edit', 'teams.delete'] },
      { label: 'Destinations', to: '/settings/destinations', perms: ['masterdata.create', 'masterdata.edit', 'masterdata.delete'] },
      { label: 'Cities / Towns', to: '/settings/cities', perms: ['masterdata.create', 'masterdata.edit', 'masterdata.delete'] },
      { label: 'States / Regions', to: '/settings/states', perms: ['masterdata.create', 'masterdata.edit', 'masterdata.delete'] },
      { label: 'Inclusions & Exclusions', to: '/settings/inclusions-exclusions', perms: ['masterdata.create', 'masterdata.edit', 'masterdata.delete'] },
    ],
  },
];

// Mobile bar icons per group (Sembark-style: calendar, payments, flower, gear)
const MOBILE_ICONS = {
  Leads: Megaphone,
  Bookings: CalendarDays,
  Accounting: Banknote,
  Services: Flower2,
  WhatsApp: MessageCircle,
  Settings: Settings,
};
// Where each group's mobile dropdown anchors so it stays on screen
const MOBILE_ALIGN = {
  Trips: 'left',
  Leads: 'center',
  Bookings: 'center',
  Accounting: 'center',
  Services: 'center',
  WhatsApp: 'center',
  Settings: 'right',
};

/**
 * What the menu shows for the signed-in person: the groups and pages they may open, and the
 * unread notification count. Shared by the top bar (phones) and the sidebar (computers) so
 * both always list exactly the same pages.
 */
export function useNavModel() {
  const { user, hasRole, hasModule, can, canAny } = useAuth();
  const { pathname } = useLocation();

  // An item shows when the role allows it (the group's and the item's own roles), or when the
  // person was given one of its permissions in Users & Roles — a sales user ticked for
  // "Hotels › Create" gets Services › Hotels without becoming operations.
  const ticked = (i) => !!(i.perms && user?.permissions && canAny(...i.perms));
  const roleOk = (g, i) => (!g.roles || hasRole(...g.roles)) && (!i.roles || hasRole(...i.roles));
  // With page ticks (Users & Roles › "Pages it can see") the tick alone decides. An older
  // server without them falls back to role + action ticks.
  const byTick = !!user?.pagePerms && user.role !== 'owner';
  const showItem = (g, i) => {
    const key = byTick && viewKeyFor(i.to);
    return key ? can(key) : roleOk(g, i) || ticked(i);
  };
  const visible = GROUPS
    // Drop items whose module the plan doesn't include (Services spans three),
    // then drop any group left with nothing to show.
    .map((g) => ({
      ...g,
      items: g.items.filter((i) => (!g.modules || hasModule(moduleForPath(i.to) ?? g.modules[0])) && showItem(g, i)),
    }))
    .filter((g) => g.items.length > 0);
  const matchGroup = (g) => g.items.some((i) => pathname.startsWith(i.to.split('?')[0]));

  const { data: countData } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: notificationsApi.unreadCount,
    refetchInterval: 30000,
    staleTime: 20000,
  });
  const unreadCount = countData?.count ?? 0;
  return { visible, matchGroup, unreadCount, showTasks: hasModule('tasks') };
}

export default function TopNav() {
  const { user, hasRole, hasModule, logout, organization } = useAuth();
  const navigate = useNavigate();
  const { visible, matchGroup, unreadCount } = useNavModel();

  const [openMenu, setOpenMenu] = useState(null); // group label | 'profile' | null
  const [term, setTerm] = useState('');
  const leftGroups = visible.filter((g) => g.side === 'left');
  const rightGroups = visible.filter((g) => g.side === 'right');
  const closeAll = () => setOpenMenu(null);
  const handleLogout = async () => { closeAll(); await logout(); navigate('/login'); };

  const submit = (e) => {
    e.preventDefault();
    if (!term.trim()) return;
    closeAll();
    navigate(`/trips?status=all&q=${encodeURIComponent(term.trim())}`);
  };

  const initials = (user?.name || 'U').split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);

  // Plain-text nav link on the white bar; the current section sits in a soft brand pill.
  const navBtn = (active) => cn(
    'rounded-lg px-3 py-1.5 text-[13.5px] font-semibold transition-colors',
    active ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  );

  const dropdown = (g, align = 'left') => (
    <div className={cn(
      'absolute top-full z-50 mt-2 w-60 max-w-[calc(100vw-16px)] overflow-hidden rounded-xl border border-slate-200/80 bg-white p-1.5 text-slate-700 shadow-lg',
      align === 'right' ? 'right-0' : align === 'center' ? 'left-1/2 -translate-x-1/2' : 'left-0'
    )}>
      {g.items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.to === '/trips'}
          onClick={closeAll}
          className={({ isActive }) => cn(
            'block rounded-lg px-3 py-2 text-[13px] transition-colors',
            isActive ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
          )}
        >
          {it.label}
        </NavLink>
      ))}
    </div>
  );

  const groupButton = (g, align) => {
    const isOpen = openMenu === g.label;
    return (
      <div key={g.label} className="relative">
        <button onClick={() => setOpenMenu(isOpen ? null : g.label)} className={navBtn(matchGroup(g) || isOpen)}>
          {g.label}
        </button>
        {isOpen && dropdown(g, align)}
      </div>
    );
  };

  // Mobile bar item — "Trips" stays a text label, the rest collapse to icons
  // that open the same dropdown menus (Sembark mobile design).
  const mobileGroupBtn = (g) => {
    const isOpen = openMenu === `m:${g.label}`;
    const Icon = MOBILE_ICONS[g.label];
    return (
      <div key={g.label} className="relative lg:hidden">
        <button
          onClick={() => setOpenMenu(isOpen ? null : `m:${g.label}`)}
          title={g.label}
          aria-label={g.label}
          className={cn(
            'flex h-9 items-center justify-center rounded-lg transition-colors',
            Icon ? 'w-9' : 'px-2.5 text-[13.5px] font-semibold',
            matchGroup(g) || isOpen ? 'bg-brand-50 text-brand-700' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
          )}
        >
          {Icon ? <Icon size={17} strokeWidth={1.9} /> : g.label}
        </button>
        {isOpen && dropdown(g, MOBILE_ALIGN[g.label] || 'right')}
      </div>
    );
  };

  return (
    <>
      <style>{`
        .tc-header { background: rgba(255,255,255,.92); backdrop-filter: saturate(180%) blur(8px); border-bottom: 1px solid #e6e9f0; box-shadow: 0 1px 2px rgba(16,24,40,.03); }
        .notif-dot { box-shadow: 0 0 0 2px #fff; }
      `}</style>

      <header className="tc-header sticky top-0 z-40 text-slate-700 lg:hidden">
        <div className="flex h-[58px] items-center gap-1 px-3 sm:px-5">
          {/* Brand — logo only, like the reference */}
          <Link to="/" onClick={closeAll} title={organization?.name || "Trip CRM"} className="mr-1.5 flex shrink-0 items-center gap-2.5 sm:mr-4">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gold sm:h-9 sm:w-9 shadow-sm shadow-gold-600/30 transition hover:brightness-110">
              <Compass size={17} className="text-white" />
            </span>
            <span className="hidden max-w-[150px] truncate text-[14.5px] font-bold tracking-tight text-slate-900 xl:block">{organization?.name || 'Trip CRM'}</span>
          </Link>

          {/* Left nav */}
          <nav className="hidden items-center gap-1 lg:flex">
            {leftGroups.map((g) => groupButton(g, 'left'))}
            {hasModule('tasks') && (
              <NavLink to="/tasks" onClick={closeAll} className={({ isActive }) => navBtn(isActive)}>
                Tasks
              </NavLink>
            )}
          </nav>

          {/* Search — centered */}
          <form onSubmit={submit} className="mx-auto hidden w-full max-w-xl items-center px-4 md:flex">
            <div className="flex w-full items-center gap-2.5 rounded-xl bg-slate-100/80 px-3.5 py-[8px] ring-1 ring-transparent transition focus-within:bg-white focus-within:ring-brand-300 focus-within:shadow-sm">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                value={term}
                onChange={(e) => setTerm(e.target.value)}
                placeholder="Search for trips…"
                className="w-full bg-transparent text-[13px] text-slate-800 outline-none placeholder:text-slate-400"
              />
              {term && (
                <button type="button" onClick={() => setTerm('')} className="shrink-0 text-slate-400 hover:text-slate-700">
                  <X size={12} />
                </button>
              )}
            </div>
          </form>

          {/* Right side */}
          <div className="ml-auto flex items-center gap-0.5 md:ml-0 lg:gap-1">
            <nav className="hidden items-center gap-1 lg:flex">
              {rightGroups.map((g) => groupButton(g, 'right'))}
            </nav>

            {/* Mobile: every group as an icon (Trips keeps its text label) */}
            {visible.map((g) => mobileGroupBtn(g))}

            {/* Notifications — link on desktop, dropdown on mobile */}
            <Link
              to="/notifications"
              onClick={closeAll}
              className="relative ml-1 hidden h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 lg:flex"
              title="Notifications"
            >
              <Bell size={16} />
              {unreadCount > 0 && <span className="notif-dot absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-red-500" />}
            </Link>
            <div className="relative lg:hidden">
              <button
                onClick={() => setOpenMenu(openMenu === 'm:bell' ? null : 'm:bell')}
                title="Notifications"
                aria-label="Notifications"
                className={cn('relative flex h-9 w-9 items-center justify-center rounded-lg transition-colors', openMenu === 'm:bell' ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900')}
              >
                <Bell size={17} strokeWidth={1.9} />
                {unreadCount > 0 && <span className="notif-dot absolute right-2 top-2 h-2 w-2 rounded-full bg-red-500" />}
              </button>
              {openMenu === 'm:bell' && (
                <div className="absolute right-0 top-full z-50 mt-1 w-64 max-w-[calc(100vw-16px)] overflow-hidden rounded-lg border border-slate-100 bg-white py-1 text-slate-700 shadow-2xl">
                  <Link to="/notifications" onClick={closeAll} className="flex items-center gap-1 px-4 py-2.5 text-[12.5px] font-semibold text-sky-700 hover:bg-slate-50">
                    Notifications <ChevronRight size={13} />
                  </Link>
                  <p className="border-y border-slate-100 px-4 py-4 text-center text-[12px] text-slate-400">
                    {unreadCount > 0 ? `${unreadCount} unread notification${unreadCount === 1 ? '' : 's'}` : 'All caught up!'}
                  </p>
                  <Link to="/notifications" onClick={closeAll} className="flex items-center gap-1 px-4 py-2.5 text-[12.5px] font-medium text-sky-700 hover:bg-slate-50">
                    View All Notifications <ChevronRight size={13} />
                  </Link>
                </div>
              )}
            </div>

            {/* Home / dashboard */}
            <NavLink
              to="/"
              end
              onClick={closeAll}
              title="Dashboard"
              className={({ isActive }) => cn(
                'hidden h-9 w-9 items-center justify-center rounded-lg transition lg:flex',
                isActive ? 'bg-brand-50 text-brand-700' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
              )}
            >
              <Home size={16} />
            </NavLink>

            {/* Profile — icon only */}
            <div className="relative">
              <button
                onClick={() => setOpenMenu(openMenu === 'profile' ? null : 'profile')}
                title={user?.name}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 lg:ml-1 lg:h-9 lg:w-9 text-[12px] font-bold text-brand-700 shadow-sm transition hover:brightness-110"
              >
                {initials}
              </button>

              {openMenu === 'profile' && (
                <div className="absolute right-0 top-full z-50 mt-2 w-60 overflow-hidden rounded-xl border border-slate-200/80 bg-white py-1 text-slate-700 shadow-lg">
                  <div className="flex items-center gap-2.5 border-b border-slate-100 px-3 pb-2.5 pt-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-100 text-[11px] font-bold text-brand-700">
                      {initials}
                    </span>
                    <span className="min-w-0">
                      <p className="truncate text-[12.5px] font-semibold text-slate-800">{user?.name}</p>
                      <p className="text-[10.5px] capitalize text-slate-400">{user?.role}</p>
                    </span>
                  </div>
                  <Link to="/settings/profile" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-slate-600 hover:bg-slate-50">
                    <Settings size={13} className="text-slate-400" /> My Profile
                  </Link>
                  {hasRole('admin', 'manager') && (
                    <Link to="/settings/organization" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-slate-600 hover:bg-slate-50">
                      <Building2 size={13} className="text-slate-400" /> Organization
                    </Link>
                  )}
                  <div className="mx-2 my-1 border-t border-slate-100" />
                  <Link to="/" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-slate-600 hover:bg-slate-50">
                    <Home size={13} className="text-slate-400" /> Dashboard
                  </Link>
                  {hasModule('tasks') && (
                    <Link to="/tasks" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-slate-600 hover:bg-slate-50">
                      <ClipboardList size={13} className="text-slate-400" /> All Tasks
                    </Link>
                  )}
                  <Link to="/notifications" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-slate-600 hover:bg-slate-50">
                    <Bell size={13} className="text-slate-400" /> Notifications
                  </Link>
                  <Link to="/whats-new" onClick={closeAll} className="flex items-center gap-2 px-3 py-2 text-[12.5px] text-amber-600 hover:bg-amber-50">
                    <Sparkles size={13} /> What's New
                  </Link>
                  <div className="mx-2 my-1 border-t border-slate-100" />
                  <button onClick={handleLogout} className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-red-600 hover:bg-red-50">
                    <LogOut size={13} /> Sign Out
                  </button>
                </div>
              )}
            </div>

          </div>
        </div>
      </header>

      {/* Click-away backdrop for dropdowns */}
      {openMenu && <div className="fixed inset-0 z-30" onClick={() => setOpenMenu(null)} aria-hidden="true" />}
    </>
  );
}
