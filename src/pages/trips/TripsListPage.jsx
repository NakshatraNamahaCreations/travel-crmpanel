import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Search, SlidersHorizontal, Plus, RefreshCw, Info, Phone, X, MoreVertical, Tag as TagIcon, Ban, MessageSquarePlus, MessageSquare, UserRound, Mail, CalendarDays, ArrowUpDown, Download, Upload, FileSpreadsheet, FileText, ChevronsLeft, ChevronsRight } from 'lucide-react';
import { format, formatDistanceToNow } from 'date-fns';
import toast from 'react-hot-toast';
import { queriesApi } from '../../api/queries.js';
import { commentsApi } from '../../api/comments.js';
import { destinationsApi, querySourcesApi, tagsApi, teamsApi, usersApi } from '../../api/masterData.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import AsyncSelect from '../../components/form/AsyncSelect.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import UnassignedLeadsBanner from '../../components/UnassignedLeadsBanner.jsx';
import { cn } from '../../lib/cn.js';
import { tripNo, localInputToIso } from '../../lib/format.js';

const PAGE_SIZE = 15;
const OPEN_LEAD = ['new_query', 'in_progress', 'in_conversation'];
// Follow-ups are mandatory until a lead is closed: the next one, red when missing or overdue.
function NextFollowUp({ q }) {
  if (!OPEN_LEAD.includes(q.status)) return null;
  if (!q.nextFollowUp) return <p className="text-[11.5px] font-semibold text-red-600">No follow-up set</p>;
  const d = new Date(q.nextFollowUp);
  const late = d < new Date();
  return (
    <p className={cn('whitespace-nowrap text-[11.5px] font-semibold', late ? 'text-red-600' : 'text-emerald-700')}>
      <CalendarDays size={11} className="mr-1 inline -translate-y-px" />{format(d, 'd MMM, h:mm a')}{late ? ' · overdue' : ''}
    </p>
  );
}
// Who a lead is assigned to: initials + name, or an amber "Unassigned" so gaps stand out.
function AssigneeChip({ user, small = false }) {
  if (!user?.name) {
    return <span className={cn('whitespace-nowrap rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-700', small ? 'text-[10.5px]' : 'text-xs')}>Unassigned</span>;
  }
  const initials = user.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toUpperCase()).join('');
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap" title={user.email ? `${user.name} · ${user.email}` : user.name}>
      <span className={cn('grid shrink-0 place-items-center rounded-full bg-brand-100 font-semibold text-brand-700', small ? 'h-5 w-5 text-[9px]' : 'h-6 w-6 text-[10px]')}>{initials}</span>
      <span className={cn('font-medium text-gray-800', small ? 'text-[11.5px]' : 'text-[13px]')}>{user.name}</span>
    </span>
  );
}

const EMPTY_FILTERS = { destinations: [], sources: [], tags: [], salesTeam: null, owners: [], createdAfter: '', createdBefore: '', startAfter: '', startBefore: '' };

function countActive(f) {
  if (!f) return 0;
  return (f.destinations?.length ? 1 : 0) + (f.sources?.length ? 1 : 0) + (f.tags?.length ? 1 : 0) +
    (f.salesTeam ? 1 : 0) + (f.owners?.length ? 1 : 0) +
    (f.createdAfter || f.createdBefore ? 1 : 0) + (f.startAfter || f.startBefore ? 1 : 0);
}

const TABS = [
  { value: 'new_query', label: 'New Query' },
  { value: 'in_conversation', label: 'In Conversation' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'converted', label: 'Converted' },
  { value: 'on_trip', label: 'On Trip' },
  { value: 'past', label: 'Past Trips' },
  { value: 'canceled', label: 'Canceled' },
  { value: 'dropped', label: 'Dropped' },
  { value: 'dead', label: 'Dead Leads' },
  { value: 'all', label: 'All' },
];

const SORT_OPTIONS = [
  { value: 'followupAsc', label: 'Oldest Follow-Up First' },
  { value: 'followupDesc', label: 'Latest Follow-Up First' },
  { value: 'startDate', label: 'Start Date : Ascending' },
  { value: '-createdAt', label: 'Latest Created First' },
  { value: '-pax.adults', label: 'Pax : Most Adults First' },
  { value: '-nights', label: 'Duration : Longest Duration First' },
];

const STATUS_BADGE = {
  new_query: 'bg-blue-50 text-blue-700 ring-1 ring-inset ring-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-1 ring-inset ring-amber-200',
  converted: 'bg-emerald-50 text-emerald-700 ring-1 ring-inset ring-emerald-200',
  in_conversation: 'bg-cyan-50 text-cyan-700 ring-1 ring-inset ring-cyan-200',
  on_trip: 'bg-violet-50 text-violet-700 ring-1 ring-inset ring-violet-200',
  past: 'bg-slate-50 text-slate-600 ring-1 ring-inset ring-slate-200',
  canceled: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
  dropped: 'bg-red-50 text-red-700 ring-1 ring-inset ring-red-200',
  dead: 'bg-zinc-100 text-zinc-600 ring-1 ring-inset ring-zinc-300',
};

export default function TripsListPage() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const status = params.get('status') || 'new_query';
  const urlQ = params.get('q') || '';
  const [search, setSearch] = useState(urlQ);
  const [debounced, setDebounced] = useState(urlQ);
  const [showFilters, setShowFilters] = useState(false);
  const [applied, setApplied] = useState(null);
  const [page, setPage] = useState(1);
  const [menuFor, setMenuFor] = useState(null);   // query id whose kebab menu is open
  const [menuPos, setMenuPos] = useState({ x: 0, y: 0, up: false }); // anchor for the fixed-position menu
  const [tagsFor, setTagsFor] = useState(null);   // query object being tag-edited
  const [followFor, setFollowFor] = useState(null); // query object getting a follow-up
  const [sort, setSort] = useState('-createdAt');
  const [sortOpen, setSortOpen] = useState(false);
  // Desktop: the status tab column folds away so the trips table gets the full width.
  // Remembered on this computer.
  const [tabsFolded, setTabsFolded] = useState(() => {
    try { return localStorage.getItem('tcrm_trip_tabs_folded') === '1'; } catch { return false; }
  });
  const foldTabs = (v) => {
    setTabsFolded(v);
    try { localStorage.setItem('tcrm_trip_tabs_folded', v ? '1' : '0'); } catch { /* storage blocked */ }
  };
  const navigate = useNavigate();
  const qc = useQueryClient();

  // Translate applied advanced filters into list query params.
  const filterParams = () => {
    const p = {};
    const f = applied;
    if (!f) return p;
    if (f.destinations?.length) p.destination = f.destinations.map((d) => d._id).join(',');
    if (f.sources?.length) p.source = f.sources.map((s) => s._id).join(',');
    if (f.tags?.length) p.tags = f.tags.map((t) => t._id).join(',');
    if (f.salesTeam) p.salesTeam = f.salesTeam._id;
    if (f.owners?.length) p.owner = f.owners.map((o) => o._id).join(',');
    if (f.createdAfter) p.createdAfter = f.createdAfter;
    if (f.createdBefore) p.createdBefore = f.createdBefore;
    if (f.startAfter) p.startAfter = f.startAfter;
    if (f.startBefore) p.startBefore = f.startBefore;
    return p;
  };
  const activeCount = countActive(applied);

  // Sync when the global navbar search drives a new ?q=
  useEffect(() => {
    setSearch(urlQ);
    setDebounced(urlQ);
  }, [urlQ]);

  // Debounce the search box.
  const onSearch = (v) => {
    setSearch(v);
    clearTimeout(window.__tripSearch);
    window.__tripSearch = setTimeout(() => setDebounced(v), 350);
  };

  // Switching tabs/search/filters changes the result set — back to page 1
  // so you're never stranded past the end of a smaller filtered list.
  useEffect(() => { setPage(1); }, [status, debounced, applied, sort]);

  // Refreshes on its own so new leads appear without pressing Refresh (only while the tab is open).
  const statsQ = useQuery({ queryKey: ['query-stats'], queryFn: queriesApi.stats, refetchInterval: 10000 });
  const listQ = useQuery({
    queryKey: ['queries', status, debounced, applied, page, sort],
    queryFn: () => queriesApi.list({ status, search: debounced, page, limit: PAGE_SIZE, sort, ...filterParams() }),
    refetchInterval: 5000,
  });

  const counts = Object.fromEntries((statsQ.data?.counts || []).map((c) => [c.value, c.count]));
  const items = listQ.data?.data || [];
  const meta = listQ.data?.meta;

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['queries'] });
    qc.invalidateQueries({ queryKey: ['query-stats'] });
  };

  const cancelMut = useMutation({
    mutationFn: ({ id, comment }) => queriesApi.setStatus(id, 'canceled', undefined, undefined, comment),
    onSuccess: () => { toast.success('Query canceled'); refresh(); },
    onError: (e) => toast.error(e.message || 'Could not cancel'),
  });
  const cancelQuery = (q) => {
    setMenuFor(null);
    // A comment is required for every stage move; it is saved in the lead's notes.
    const comment = window.prompt(`Cancel query ${tripNo(q.queryNumber)}? Write why (required):`);
    if (comment === null) return;
    if (comment.trim().length < 3) return toast.error('A comment is required to cancel');
    cancelMut.mutate({ id: q._id, comment: comment.trim() });
  };

  // Kebab actions menu — shared by the desktop table rows and the mobile cards.
  const kebabMenu = (q) => can('trips.edit') && (
    <>
      <button
        onClick={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setMenuPos({ x: r.right, y: r.bottom, up: r.bottom + 150 > window.innerHeight });
          setMenuFor(menuFor === q._id ? null : q._id);
        }}
        className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        <MoreVertical size={16} />
      </button>
      {menuFor === q._id && (
        <div
          className="fixed z-20 w-44 overflow-hidden rounded-xl border border-slate-100 bg-white py-1 text-left shadow-2xl"
          style={{
            left: Math.max(8, menuPos.x - 176),
            ...(menuPos.up ? { bottom: window.innerHeight - menuPos.y + 32 } : { top: menuPos.y + 4 }),
          }}
        >
          {['in_progress', 'in_conversation'].includes(q.status) ? (
            <button
              onClick={() => { setMenuFor(null); setFollowFor(q); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-slate-700 hover:bg-slate-50"
            >
              <MessageSquarePlus size={13} className="text-slate-400" /> Add Follow-up
            </button>
          ) : (
            <button
              onClick={() => { setMenuFor(null); navigate(`/trips/${q._id}/quote/new`); }}
              className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-slate-700 hover:bg-slate-50"
            >
              <Plus size={13} className="text-slate-400" /> Create Quote
            </button>
          )}
          <button
            onClick={() => { setMenuFor(null); setTagsFor(q); }}
            className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-slate-700 hover:bg-slate-50"
          >
            <TagIcon size={13} className="text-slate-400" /> Update Tags
          </button>
          <button
            onClick={() => cancelQuery(q)}
            className="flex w-full items-center gap-2 px-3 py-2 text-[12.5px] text-amber-600 hover:bg-amber-50"
          >
            <Ban size={13} /> Cancel Query
          </button>
        </div>
      )}
    </>
  );

  return (
    <div className="flex flex-col lg:min-h-[calc(100vh-4rem)] lg:flex-row">
      {/* Sidebar tabs */}
      <aside className={cn('w-full shrink-0 border-b border-slate-200/80 bg-white py-3 transition-[width] duration-200 lg:border-b-0 lg:border-r lg:py-5', tabsFolded ? 'lg:w-14' : 'lg:w-56')}>
        {tabsFolded ? (
          <div className="hidden flex-col items-center gap-3 lg:flex">
            <button onClick={() => foldTabs(false)} title="Show the Trips tabs" aria-label="Show the Trips tabs" className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700">
              <ChevronsRight size={17} />
            </button>
            <span className="select-none text-[12px] font-semibold uppercase tracking-wider text-slate-400 [writing-mode:vertical-rl]">{TABS.find((t) => t.value === status)?.label || 'Trips'}</span>
          </div>
        ) : (
          <div className="hidden items-center justify-between px-5 pb-3 lg:flex">
            <h2 className="text-[19px] font-bold tracking-tight text-slate-900">Trips</h2>
            <button onClick={() => foldTabs(true)} title="Hide the tabs for a wider list" aria-label="Hide the Trips tabs" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <ChevronsLeft size={17} />
            </button>
          </div>
        )}

        {/* Mobile header — title, search, actions above the tab strip (Sembark order) */}
        <div className="space-y-3 px-3 pb-3 lg:hidden">
          <h2 className="text-xl font-bold text-gray-900">Trips</h2>
          <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2">
            <Search size={16} className="text-gray-400" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search by id, guest, phone numbers..."
              className="w-full text-sm outline-none"
            />
            <button onClick={() => setShowFilters(true)} className="relative text-gray-400 hover:text-brand-600" title="Advanced Filters">
              <SlidersHorizontal size={16} />
              {activeCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">{activeCount}</span>
              )}
            </button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {can('trips.create') && (
              <Link to="/trips/new" className="btn-primary whitespace-nowrap text-sm">
                <Plus size={15} /> Add New Query
              </Link>
            )}
            {can('imports.create') && <Link to="/trips/upload" className="btn-secondary whitespace-nowrap text-sm"><Upload size={14} /> Import</Link>}
            <ExportMenu params={() => ({ status, search: debounced, sort, ...filterParams() })} small />
          </div>
        </div>

        <nav className={cn('flex no-scrollbar overflow-x-auto lg:space-y-0.5 lg:px-3', tabsFolded ? 'lg:hidden' : 'lg:block')}>
          {TABS.map((tab) => {
            const active = status === tab.value;
            const count = tab.value === 'all' ? statsQ.data?.all : counts[tab.value];
            return (
              <button
                key={tab.value}
                onClick={() => setParams({ status: tab.value })}
                className={cn(
                  'flex shrink-0 items-center justify-between gap-2 whitespace-nowrap px-4 py-2.5 text-[13.5px] transition-colors lg:w-full lg:rounded-lg lg:px-3 lg:py-2',
                  active
                    ? 'border-b-2 border-brand-600 font-semibold text-brand-700 lg:border-b-0 lg:bg-brand-50'
                    : 'font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                )}
              >
                <span>{tab.label}</span>
                {count != null && count > 0 && (
                  <span className={cn('min-w-[22px] rounded-full px-1.5 py-px text-center text-[11px] font-semibold tabular-nums', active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500')}>
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main */}
      <section className="min-w-0 flex-1">
        <div className="hidden items-center justify-end gap-3 border-b border-slate-200/80 bg-white px-4 py-3 sm:px-6 lg:flex">
          {tabsFolded && (
            <select
              value={status}
              onChange={(e) => setParams({ status: e.target.value })}
              aria-label="Trips tab"
              className="input h-[42px] w-52 shrink-0 py-1 text-sm font-semibold text-slate-800"
            >
              {TABS.map((t) => {
                const n = t.value === 'all' ? statsQ.data?.all : counts[t.value];
                return <option key={t.value} value={t.value}>{t.label}{n ? ` (${n})` : ''}</option>;
              })}
            </select>
          )}
          <div className="flex flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2 transition focus-within:border-brand-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100">
            <Search size={16} className="text-gray-400" />
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              placeholder="Search by id, guest, phone numbers..."
              className="w-full text-sm outline-none"
            />
            <button onClick={() => setShowFilters(true)} className="relative text-gray-400 hover:text-brand-600" title="Advanced Filters">
              <SlidersHorizontal size={16} />
              {activeCount > 0 && (
                <span className="absolute -right-1.5 -top-1.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-brand-600 text-[9px] font-bold text-white">{activeCount}</span>
              )}
            </button>
          </div>
          <ExportMenu params={() => ({ status, search: debounced, sort, ...filterParams() })} />
          {can('imports.create') && <Link to="/trips/upload" className="btn-secondary whitespace-nowrap"><Upload size={16} /> Import</Link>}
          {can('trips.create') && (
            <Link to="/trips/new" className="btn-primary whitespace-nowrap">
              <Plus size={16} /> Add New Query
            </Link>
          )}
        </div>

        <div className="px-3 py-4 sm:p-6">
          {listQ.isLoading ? (
            <div className="py-20 text-center text-gray-400">Loading…</div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <Info className="mb-3 text-gray-300" size={40} />
              <p className="text-lg text-gray-600">No results matched your search.</p>
              <button onClick={refresh} className="btn-secondary mt-4">
                <RefreshCw size={15} /> Refresh Results
              </button>
            </div>
          ) : (
            <>
            <UnassignedLeadsBanner />
            {/* Result count + Sort By (Sembark-style) */}
            <div className="mb-3 flex items-center justify-between gap-2 px-1">
              <span className="flex items-center gap-2 text-[12.5px] text-gray-600">
                {meta && (
                  <>
                    Showing {(meta.page - 1) * PAGE_SIZE + 1} - {Math.min(meta.page * PAGE_SIZE, meta.total ?? items.length)} of {meta.total ?? items.length} Items
                    <button onClick={refresh} title="Refresh" className="text-gray-400 hover:text-brand-600"><RefreshCw size={13} /></button>
                  </>
                )}
              </span>
              <div className="relative">
                <button
                  onClick={() => setSortOpen((o) => !o)}
                  className="flex items-center gap-1.5 rounded-md px-2 py-1 text-[12.5px] font-medium text-gray-600 hover:bg-gray-100 hover:text-gray-900"
                >
                  Sort By <ArrowUpDown size={13} />
                </button>
                {sortOpen && (
                  <>
                    <div className="fixed inset-0 z-30" onClick={() => setSortOpen(false)} aria-hidden="true" />
                    <div className="absolute right-0 top-full z-40 mt-1 w-72 max-w-[calc(100vw-24px)] overflow-hidden rounded-xl border border-slate-100 bg-white py-2 shadow-2xl">
                      {SORT_OPTIONS.map((o) => (
                        <label
                          key={o.value}
                          className="flex cursor-pointer items-center gap-2.5 px-4 py-2 text-[13px] text-slate-700 hover:bg-slate-50"
                        >
                          <input
                            type="radio"
                            name="trips-sort"
                            checked={sort === o.value}
                            onChange={() => { setSort(o.value); setSortOpen(false); }}
                            className="accent-brand-600"
                          />
                          {o.label}
                        </label>
                      ))}
                    </div>
                  </>
                )}
              </div>
            </div>

            {/* Mobile — Sembark-style trip cards */}
            <div className="md:hidden">
              <div className="space-y-3">
                {items.map((q) => (
                  <div key={q._id} className="card p-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <Link to={`/trips/${q._id}`} className="block text-[15px] font-semibold leading-snug text-brand-600">
                          {(q.destinations || []).map((d) => d.name).join(', ') || 'Trip'}
                        </Link>
                        <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[13px] font-semibold text-gray-900">
                          <span className="flex items-center gap-1.5">
                            <UserRound size={13} className="shrink-0 text-gray-400" />
                            {[q.guest?.salutation, q.guest?.name].filter(Boolean).join(' ') || '—'}
                          </span>
                          {q.guest?.phones?.[0] && (
                            <a href={`tel:+${q.guest.phones[0].countryCode}${q.guest.phones[0].number}`} className="text-gray-400 hover:text-brand-600" title="Call">
                              <Phone size={12} />
                            </a>
                          )}
                          {q.guest?.email && (
                            <a href={`mailto:${q.guest.email}`} className="text-gray-400 hover:text-brand-600" title="Email">
                              <Mail size={12} />
                            </a>
                          )}
                        </p>
                        <div className="mt-1.5 flex items-center gap-1.5 text-[11.5px] text-gray-500">
                          Assigned to <AssigneeChip user={q.owner} small />
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[13px] font-semibold text-gray-900">
                          <CalendarDays size={13} className="shrink-0 text-gray-400" />
                          {q.startDate ? format(new Date(q.startDate), 'd MMM, yyyy') : 'Flexible'} • {q.nights}N, {q.nights + 1}D
                        </p>
                        {(q.tags || []).length > 0 && (
                          <div className="mt-2 flex flex-wrap gap-1">
                            {q.tags.map((t) => (
                              <span key={t._id} className="rounded-md border border-slate-200 bg-slate-50 px-1.5 py-0.5 text-[10.5px] font-medium text-slate-600">
                                {t.name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="shrink-0 text-right text-[11.5px] leading-relaxed">
                        <p className="text-gray-500">#{tripNo(q.queryNumber)}{q.referenceId ? ` • ${q.referenceId}` : ''}{q.source?.name ? ` • ${q.source.name}` : ''}</p>
                        <p className="mt-0.5 font-semibold text-gray-800">{TABS.find((t) => t.value === q.status)?.label || q.status}</p>
                                                <p className="text-[10.5px] text-sky-600">{formatDistanceToNow(new Date(q.createdAt), { addSuffix: true })}</p>
                        <div className="mt-1 flex justify-end">{kebabMenu(q)}</div>
                      </div>
                    </div>
                    {(q.latestQuote || q.lastComment) && (
                      <div className="mt-2 space-y-1.5 border-t border-gray-100 pt-2">
                        {q.latestQuote && (
                          <p className="flex flex-wrap items-center gap-x-1.5 text-[12.5px] text-gray-500">
                            <span className="font-semibold text-gray-900">
                              <span className="text-[9.5px] font-bold uppercase tracking-wide text-gray-400">INR </span>
                              {Math.round(q.latestQuote.total).toLocaleString('en-IN')}
                            </span>
                            {q.latestQuote.by && <span>• {q.latestQuote.by}</span>}
                            <span className="text-[11px] text-gray-400">• {formatDistanceToNow(new Date(q.latestQuote.createdAt), { addSuffix: true })}</span>
                          </p>
                        )}
                        <NextFollowUp q={q} />
                        {q.lastComment && (
                          <div className="flex items-start gap-1.5">
                            <MessageSquare size={13} className="mt-0.5 shrink-0 text-gray-400" />
                            <div className="min-w-0">
                              <p className="truncate text-[12.5px] font-medium text-gray-800">{q.lastComment.body}</p>
                              <p className="text-[11px] text-gray-400">
                                {formatDistanceToNow(new Date(q.lastComment.createdAt), { addSuffix: true })}
                                {q.lastComment.by ? ` • by ${q.lastComment.by}` : ''}
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Desktop table */}
            <div className="card card-flush hidden overflow-x-auto md:block">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="border-b border-slate-200 bg-slate-50/80 text-left text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Id</th>
                    <th className="px-4 py-3">Guest</th>
                    <th className="px-4 py-3">Basic Details</th>
                    <th className="px-4 py-3">Assigned To</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Tags</th>
                    <th className="px-4 py-3">Follow-up</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="w-10 px-2 py-3"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {items.map((q) => (
                    <tr key={q._id} className="transition-colors hover:bg-brand-50/40">
                      <td className="px-4 py-3">
                        <Link to={`/trips/${q._id}`} className="font-semibold text-brand-600 hover:underline">
                          {tripNo(q.queryNumber)}
                        </Link>
                        {/* The agency's own reference for this trip — what staff quote on the
                            phone. Omitted on trips created before references existed. */}
                        {q.referenceId && (
                          <div className="mt-0.5 text-xs text-gray-400">{q.referenceId}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-gray-900">
                          {[q.guest?.salutation, q.guest?.name].filter(Boolean).join(' ') || '—'}
                        </div>
                        {q.guest?.phones?.[0] && (
                          <div className="flex items-center gap-1 text-xs text-gray-400">
                            <Phone size={11} /> +{q.guest.phones[0].countryCode} {q.guest.phones[0].number}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-gray-600">
                        {(q.destinations || []).map((d) => d.name).join(', ') || '—'}
                        <span className="text-gray-400">
                          {' '}• {q.nights}N{q.startDate ? ` • ${format(new Date(q.startDate), 'd MMM')}` : ''}
                        </span>
                      </td>
                      <td className="px-4 py-3"><AssigneeChip user={q.owner} /></td>
                      <td className="px-4 py-3">
                        <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold', STATUS_BADGE[q.status])}>
                          {TABS.find((t) => t.value === q.status)?.label || q.status}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-[180px] flex-wrap gap-1">
                          {(q.tags || []).map((t) => (
                            <span key={t._id} className="whitespace-nowrap rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                              {t.name}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <NextFollowUp q={q} />
                        {q.lastComment ? (
                          <>
                            <p className="max-w-[190px] truncate text-[12.5px] text-gray-700">{q.lastComment.body}</p>
                            <p className="text-[11px] text-gray-400">{formatDistanceToNow(new Date(q.lastComment.createdAt), { addSuffix: true })}{q.lastComment.by ? ` • by ${q.lastComment.by}` : ''}</p>
                          </>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-gray-500">
                        {format(new Date(q.createdAt), 'd MMM yyyy')}
                      </td>
                      <td className="relative px-2 py-3 text-right">{kebabMenu(q)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            </>
          )}
          <Pagination page={meta?.page || 1} totalPages={meta?.totalPages || 1} onChange={setPage} />
        </div>
      </section>

      <FiltersPanel
        open={showFilters}
        initial={applied}
        onClose={() => setShowFilters(false)}
        onApply={(f) => { setApplied(countActive(f) ? f : null); setShowFilters(false); }}
        onReset={() => { setApplied(null); setShowFilters(false); }}
      />

      {/* Click-away for the row kebab menus */}
      {menuFor && <div className="fixed inset-0 z-10" onClick={() => setMenuFor(null)} aria-hidden="true" />}

      {tagsFor && (
        <EditTagsModal
          query={tagsFor}
          onClose={() => setTagsFor(null)}
          onSaved={() => { setTagsFor(null); refresh(); }}
        />
      )}

      {followFor && (
        <AddFollowUpModal
          query={followFor}
          onClose={() => setFollowFor(null)}
          onSaved={() => { setFollowFor(null); refresh(); qc.invalidateQueries({ queryKey: ['comments'] }); qc.invalidateQueries({ queryKey: ['tasks'] }); }}
        />
      )}
    </div>
  );
}

// "Add Task/Comment" modal — logs a follow-up comment on the query, optionally
// actionable with a due date and an assignee.
function AddFollowUpModal({ query, onClose, onSaved }) {
  const [body, setBody] = useState('');
  const [actionable, setActionable] = useState(true);
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState(null);

  const saveMut = useMutation({
    mutationFn: () => commentsApi.create({
      query: query._id,
      body: body.trim(),
      isActionable: actionable,
      dueDate: localInputToIso(dueDate),
      assignedTo: assignee?._id,
    }),
    onSuccess: () => { toast.success('Follow-up added'); onSaved(); },
    onError: (e) => toast.error(e.message || 'Could not save'),
  });
  const submit = () => {
    if (!body.trim()) return toast.error('Enter a comment');
    if (actionable && !dueDate) return toast.error('Set the follow-up date and time');
    saveMut.mutate();
  };

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      <div className="fixed left-1/2 top-16 z-50 w-[560px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-white p-5 shadow-2xl animate-scale-in">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Add Task/Comment</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="label">Comment</label>
            <textarea rows={4} className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Body of the comment here…" autoFocus />
          </div>
          <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50/60 p-3">
            <input type="checkbox" checked={actionable} onChange={(e) => setActionable(e.target.checked)} className="mt-0.5 accent-brand-600" />
            <span>
              <span className="block text-sm font-medium text-slate-800">Mark it as actionable comment</span>
              <span className="text-xs text-slate-400">This will make it show up in the demanding comments section</span>
            </span>
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Due Date {actionable ? <span className="text-red-500">*</span> : <span className="font-normal text-slate-400">(optional)</span>}</label>
              <input type="datetime-local" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              <p className="mt-1 text-xs text-slate-400">If it needs to be resolved at a specific time</p>
            </div>
            <div>
              <label className="label">Assign To Someone <span className="font-normal text-slate-400">(optional)</span></label>
              <AsyncSelect loadOptions={usersApi.search} value={assignee} onChange={setAssignee} placeholder="Type to search…" />
              <p className="mt-1 text-xs text-slate-400">Please leave empty if you want to work on it yourself.</p>
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
          <button onClick={submit} disabled={saveMut.isPending} className="btn-primary">
            {saveMut.isPending ? 'Saving…' : 'Save'}
          </button>
          <button onClick={onClose} className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel</button>
        </div>
      </div>
    </>
  );
}

// "Edit Tags" modal — select existing tags (fetched dynamically) or create new
// ones on the fly; saves the tag ids onto the query.
function EditTagsModal({ query, onClose, onSaved }) {
  // Only an admin may mint a new tag; the API enforces it. Everyone else picks from the list,
  // so the create button is not offered rather than offered and refused.
  const { hasRole } = useAuth();
  const canAddTag = hasRole('admin');
  const [selected, setSelected] = useState(query.tags || []); // [{_id, name}]
  const [term, setTerm] = useState('');
  const debounced = useDebounced(term, 300);

  const searchQ = useQuery({
    queryKey: ['tags-search', debounced],
    queryFn: () => tagsApi.search(debounced, 20),
  });
  const options = searchQ.data || [];

  const isSelected = (t) => selected.some((s) => s._id === t._id);
  const toggle = (t) => setSelected((s) => (isSelected(t) ? s.filter((x) => x._id !== t._id) : [...s, t]));

  // Merge current selection into the visible list so checked tags never disappear.
  const list = [...selected.filter((s) => !options.some((o) => o._id === s._id)), ...options];
  const exactMatch = options.some((o) => o.name.toLowerCase() === term.trim().toLowerCase());

  const createMut = useMutation({
    mutationFn: () => tagsApi.create({ name: term.trim() }),
    onSuccess: (tag) => { setSelected((s) => (s.some((x) => x._id === tag._id) ? s : [...s, tag])); setTerm(''); },
    onError: (e) => toast.error(e.message || 'Could not create tag'),
  });

  const saveMut = useMutation({
    mutationFn: () => queriesApi.update(query._id, { tags: selected.map((t) => t._id) }),
    onSuccess: () => { toast.success('Tags updated'); onSaved(); },
    onError: (e) => toast.error(e.message || 'Could not save tags'),
  });

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/30" onClick={onClose} />
      <div className="fixed left-1/2 top-24 z-50 w-[440px] max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-white p-5 shadow-2xl animate-scale-in">
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-lg font-bold text-slate-900">Edit Tags</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>

        <label className="mb-1.5 block text-[13px] font-semibold text-slate-700">
          {canAddTag ? 'Select existing or create new tags' : 'Select tags'}
        </label>
        <div className="flex items-center gap-2 rounded-lg border border-slate-300 px-3 py-2">
          <Search size={14} className="text-slate-400" />
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Type to search…"
            autoFocus
            className="w-full text-sm outline-none"
          />
        </div>

        <div className="mt-3 flex max-h-52 flex-wrap content-start gap-2 overflow-y-auto">
          {list.map((t) => (
            <label
              key={t._id}
              className={cn(
                'flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[12.5px] font-medium transition-colors',
                isSelected(t) ? 'border-blue-200 bg-blue-50 text-blue-800' : 'border-slate-200 text-slate-600 hover:bg-slate-50'
              )}
            >
              <input type="checkbox" checked={isSelected(t)} onChange={() => toggle(t)} className="accent-brand-600" />
              {t.name}
            </label>
          ))}
          {canAddTag && term.trim() && !exactMatch && (
            <button
              onClick={() => createMut.mutate()}
              disabled={createMut.isPending}
              className="flex items-center gap-1.5 rounded-lg border border-dashed border-brand-300 px-2.5 py-1.5 text-[12.5px] font-medium text-brand-700 hover:bg-brand-50"
            >
              <Plus size={13} /> Create &quot;{term.trim()}&quot;
            </button>
          )}
          {!list.length && !term.trim() && (
            <p className="py-2 text-sm text-slate-400">
              {searchQ.isLoading
                ? 'Loading…'
                : canAddTag ? 'No tags yet — type a name to create one.' : 'No tags yet. An admin can add them.'}
            </p>
          )}
        </div>

        <div className="mt-4 flex items-center gap-3 border-t border-slate-100 pt-4">
          <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn-primary">
            {saveMut.isPending ? 'Saving…' : 'Save'}
          </button>
          <button onClick={onClose} className="text-sm font-medium text-slate-600 hover:text-slate-900">Cancel</button>
        </div>
      </div>
    </>
  );
}

function Field({ label, children }) {
  return (
    <div>
      <label className="mb-1.5 block text-[13px] font-semibold text-slate-700">{label}</label>
      {children}
    </div>
  );
}

function DateRange({ label, a, b, onA, onB }) {
  return (
    <Field label={label}>
      <div className="flex items-center gap-2">
        <input type="date" className="input" value={a} onChange={(e) => onA(e.target.value)} />
        <span className="text-slate-400">→</span>
        <input type="date" className="input" value={b} onChange={(e) => onB(e.target.value)} />
      </div>
    </Field>
  );
}

// Right-side Advanced Filters drawer for the trips list.
function FiltersPanel({ open, initial, onClose, onApply, onReset }) {
  const [f, setF] = useState(initial || EMPTY_FILTERS);
  useEffect(() => { setF(initial || EMPTY_FILTERS); }, [initial, open]);
  const set = (k) => (v) => setF((s) => ({ ...s, [k]: v }));
  if (!open) return null;

  return (
    <>
      <div className="fixed inset-0 z-40 bg-black/20" onClick={onClose} />
      <aside className="fixed right-0 top-0 z-50 flex h-full w-[340px] flex-col bg-white shadow-2xl animate-scale-in">
        <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
          <h3 className="font-semibold text-slate-900">Advanced Filters</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700"><X size={18} /></button>
        </div>

        <div className="flex-1 space-y-4 overflow-y-auto p-4">
          <Field label="Destinations">
            <AsyncSelect isMulti loadOptions={destinationsApi.search} value={f.destinations} onChange={set('destinations')} placeholder="Select destination(s)…" />
          </Field>
          <Field label="Trip Sources">
            <AsyncSelect isMulti loadOptions={querySourcesApi.search} value={f.sources} onChange={set('sources')} placeholder="Select source(s)…" />
          </Field>
          <Field label="Tags">
            <AsyncSelect isMulti loadOptions={tagsApi.search} value={f.tags} onChange={set('tags')} placeholder="Search & select tag(s)…" />
          </Field>
          <Field label="Sales Team">
            <AsyncSelect loadOptions={teamsApi.search} value={f.salesTeam} onChange={set('salesTeam')} placeholder="Type to search…" />
          </Field>
          <Field label="Resv/Ops Owners">
            <AsyncSelect isMulti loadOptions={usersApi.search} value={f.owners} onChange={set('owners')} placeholder="Search & select member(s)…" />
          </Field>
          <DateRange label="Created Between" a={f.createdAfter} b={f.createdBefore} onA={set('createdAfter')} onB={set('createdBefore')} />
          <DateRange label="Start-Date Between" a={f.startAfter} b={f.startBefore} onA={set('startAfter')} onB={set('startBefore')} />
        </div>

        <div className="flex items-center gap-3 border-t border-slate-200 px-4 py-3">
          <button onClick={() => onApply(f)} className="btn-primary flex-1">Apply Filters</button>
          <button onClick={onReset} className="text-sm font-medium text-slate-600 hover:text-slate-900">Reset Filters</button>
        </div>
      </aside>
    </>
  );
}

// Export the leads the list is showing — same tab, search, sort and filters — as CSV or Excel.
function ExportMenu({ params, small = false }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const close = () => setOpen(false);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [open]);

  const run = async (fmt) => {
    setOpen(false); setBusy(true);
    try {
      const { blob, filename, rows } = await queriesApi.exportFile(params(), fmt);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url; a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast.success(`Exported ${rows} lead${rows === 1 ? '' : 's'}`);
    } catch (e) {
      toast.error(e.message || 'Export failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative" onClick={(e) => e.stopPropagation()}>
      <button type="button" onClick={() => setOpen((v) => !v)} disabled={busy}
        className={cn('btn-secondary whitespace-nowrap', small && 'text-sm')} title="Download the leads in this list">
        {busy ? <RefreshCw size={small ? 14 : 16} className="animate-spin" /> : <Download size={small ? 14 : 16} />} Export
      </button>
      {open && (
        <div className="absolute right-0 z-30 mt-1 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 text-sm shadow-lg">
          <button type="button" onClick={() => run('xlsx')} className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50">
            <FileSpreadsheet size={15} className="text-green-600" /> Excel (.xlsx)
          </button>
          <button type="button" onClick={() => run('csv')} className="flex w-full items-center gap-2 px-3 py-2 text-left text-slate-700 hover:bg-slate-50">
            <FileText size={15} className="text-slate-500" /> CSV (.csv)
          </button>
          <p className="border-t border-slate-100 px-3 py-1.5 text-[11px] text-slate-400">Uses the current tab, search and filters.</p>
        </div>
      )}
    </div>
  );
}
