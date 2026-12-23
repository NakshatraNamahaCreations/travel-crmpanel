import { Suspense, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router-dom';
import { ChevronLeft, ChevronRight, LogOut, Menu, X } from 'lucide-react';
import { PageLoading } from './PageLoading.jsx';
import { cn } from '../lib/cn.js';

// The CRM's look (light menu on the left, orange brand, white content card) for the areas
// that are not a company CRM: the platform owner panel and the Supplier Marketplace area.
// Phones get a top bar with a menu button instead of the sidebar.
//
// links: [{ to, label, icon, end? }]

export default function PortalShell({ brandIcon: BrandIcon, brandTitle, brandSub, home, links, userName, userSub, onLogout, foldKey }) {
  const [folded, setFolded] = useState(() => {
    try { return localStorage.getItem(foldKey) === '1'; } catch { return false; }
  });
  const fold = (v) => {
    setFolded(v);
    try { localStorage.setItem(foldKey, v ? '1' : '0'); } catch { /* storage blocked */ }
  };
  const [mobileOpen, setMobileOpen] = useState(false);

  const item = (active) => cn(
    'flex items-center gap-3 rounded-lg px-3 py-2 text-[14.5px] transition-colors',
    folded && 'justify-center px-0',
    active ? 'bg-brand-50 font-medium text-brand-600' : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
  );

  const brand = (
    <Link to={home} title={brandTitle} className="flex min-w-0 items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-sm shadow-brand-500/30">
        <BrandIcon size={19} strokeWidth={2.2} />
      </span>
      {!folded && (
        <span className="min-w-0">
          <span className="block truncate text-[17px] font-semibold leading-tight tracking-tight text-slate-900">{brandTitle}</span>
          <span className="block text-[12px] leading-tight text-slate-500">{brandSub}</span>
        </span>
      )}
    </Link>
  );

  return (
    <div className="flex min-h-screen bg-surface">
      {/* Computer screens: sidebar */}
      <aside className={cn(
        'sticky top-0 z-40 hidden h-screen shrink-0 flex-col bg-surface text-slate-700 transition-[width] duration-200 lg:flex',
        folded ? 'w-[76px]' : 'w-[260px]'
      )}>
        <div className={cn('flex h-[72px] shrink-0 items-center px-6', folded && 'justify-center px-0')}>{brand}</div>

        <button type="button" onClick={() => fold(!folded)} title={folded ? 'Expand menu' : 'Collapse menu'}
          className="absolute -right-3 top-1/2 z-40 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:border-brand-300 hover:text-brand-600">
          {folded ? <ChevronRight size={14} /> : <ChevronLeft size={14} />}
        </button>

        <nav className="no-scrollbar flex-1 overflow-y-auto px-3 pb-4 pt-3">
          {!folded && <p className="mb-2 px-3 text-[12.5px] font-semibold uppercase tracking-[0.06em] text-slate-500">Workspace</p>}
          <div className="space-y-0.5">
            {links.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end} title={label} className={({ isActive }) => item(isActive)}>
                <Icon size={18} strokeWidth={1.8} className="shrink-0" />
                {!folded && label}
              </NavLink>
            ))}
          </div>
        </nav>

        <div className={cn('shrink-0 border-t border-slate-200/80 px-6 py-4', folded && 'px-0 text-center')}>
          {folded ? (
            <button type="button" onClick={onLogout} title="Log out" className="mx-auto flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-brand-600">
              <LogOut size={17} />
            </button>
          ) : (
            <div className="flex items-end justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14.5px] font-semibold text-slate-900">{userName}</p>
                <p className="truncate text-[13px] text-slate-500">{userSub}</p>
              </div>
              <button type="button" onClick={onLogout} className="shrink-0 text-[14px] font-medium text-brand-600 underline decoration-brand-300 underline-offset-4 hover:text-brand-700">
                Log out
              </button>
            </div>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Phones: top bar */}
        <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur lg:hidden">
          <div className="flex h-[58px] items-center gap-2 px-3 sm:px-5">
            {brand}
            <button className="ml-auto rounded-lg p-2 text-slate-600 hover:bg-slate-100" onClick={() => setMobileOpen((o) => !o)} aria-label="Menu">
              {mobileOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
          {mobileOpen && (
            <nav className="space-y-0.5 border-t border-slate-100 px-3 py-2" onClick={() => setMobileOpen(false)}>
              {links.map(({ to, label, icon: Icon, end }) => (
                <NavLink key={to} to={to} end={end} className={({ isActive }) => item(isActive)}>
                  <Icon size={18} strokeWidth={1.8} className="shrink-0" /> {label}
                </NavLink>
              ))}
              <div className="flex items-center justify-between border-t border-slate-100 px-3 pt-3 pb-1">
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-slate-900">{userName}</p>
                  <p className="truncate text-[12.5px] text-slate-500">{userSub}</p>
                </div>
                <button type="button" onClick={onLogout} className="text-[14px] font-medium text-brand-600 underline underline-offset-4">Log out</button>
              </div>
            </nav>
          )}
        </header>

        {/* Quiet spacer the height of the CRM's top bar, so content lines up the same way */}
        <div className="hidden h-[16px] lg:block" />
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:mb-3 lg:mr-3 lg:rounded-2xl lg:border lg:border-slate-200/80 lg:bg-white lg:p-8 lg:shadow-[0_1px_2px_rgba(16,24,40,.03)]">
          <Suspense fallback={<PageLoading />}><Outlet /></Suspense>
        </main>
      </div>
    </div>
  );
}
