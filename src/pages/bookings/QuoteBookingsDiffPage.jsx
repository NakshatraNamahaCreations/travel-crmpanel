import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, RefreshCw, Check, Minus } from 'lucide-react';
import { format } from 'date-fns';
import { bookingsApi } from '../../api/bookings.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import Pagination from '../../components/ui/Pagination.jsx';
import { cn } from '../../lib/cn.js';

const PAGE_SIZE = 15;

const TABS = [
  { key: 'upcoming', label: 'Upcoming' },
  { key: 'on_trip', label: 'On Trip' },
  { key: 'past', label: 'Past' },
  { key: 'all', label: 'All' },
];

const paxLabel = (pax) => {
  if (!pax) return '';
  const a = pax.adults || 0;
  const c = (pax.children || []).length;
  return `${a}A${c ? `, ${c}C` : ''}`;
};

export default function QuoteBookingsDiffPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  useEffect(() => setPage(1), [tab, debounced]);

  const { data, isLoading } = useQuery({
    queryKey: ['quote-diff', tab, debounced, page],
    queryFn: () => bookingsApi.quoteDiff({ tab, search: debounced, page, limit: PAGE_SIZE }),
  });
  const items = data?.data || [];
  const meta = data?.meta;
  const refresh = () => qc.invalidateQueries({ queryKey: ['quote-diff'] });
  const dt = (d) => (d ? format(new Date(d), 'd MMM') : '—');

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold text-slate-900">Trip Quote &amp; Booking Diffs</h1>
        <div className="flex w-full items-center sm:w-72 gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <Search size={15} className="text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search…" className="w-full text-sm outline-none" />
        </div>
      </div>

      <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
        <aside className="-mx-1 flex w-full gap-1 no-scrollbar overflow-x-auto px-1 pb-1 lg:mx-0 lg:w-36 lg:shrink-0 lg:flex-col lg:gap-0 lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
          {TABS.map((t) => (
            <button key={t.key} onClick={() => setTab(t.key)} className={cn('block shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm lg:w-full', tab === t.key ? 'bg-brand-50 font-semibold text-brand-700' : 'text-slate-600 hover:bg-slate-50')}>
              {t.label}
            </button>
          ))}
        </aside>

        <div className="min-w-0 flex-1">
          <div className="mb-2 flex items-center gap-2 text-sm text-slate-500">
            Showing {data?.meta?.total ?? items.length} Items
            <button onClick={refresh} className="text-slate-400 hover:text-slate-700"><RefreshCw size={14} /></button>
          </div>
          <div className="card card-flush overflow-x-auto rt-wrap">
            <table className="rt w-full text-sm">
              <thead className="bg-slate-100 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Trip ID</th>
                  <th className="px-4 py-3">Details</th>
                  <th className="px-4 py-3">Team</th>
                  <th className="px-4 py-3">Reservations</th>
                  <th className="px-4 py-3">Operations</th>
                  <th className="px-4 py-3">Last Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {isLoading ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">Loading…</td></tr>
                ) : !items.length ? (
                  <tr><td colSpan={6} className="py-12 text-center text-slate-400">No bookings with quotes.</td></tr>
                ) : items.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50">
                    <td data-th="Trip ID" className="px-4 py-3"><Link to={`/bookings/${b._id}`} className="font-medium text-brand-700 hover:underline">{b.bookingNumber}</Link></td>
                    <td data-card="title" className="px-4 py-3">
                      <div className="text-slate-700">{b.title || b.guest?.name || '—'}</div>
                      <div className="text-xs text-slate-400">{dt(b.startDate)} · {b.nights ? `${b.nights}N` : ''} · {paxLabel(b.pax)}</div>
                    </td>
                    <td data-th="Team" className="px-4 py-3 text-slate-500">{b.owner?.name || '—'}</td>
                    <td data-th="Reservations" className="px-4 py-3">
                      {b.hasDiff
                        ? (
                          <div>
                            <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">Diff</span>
                            {/* Quote services with no booking line (e.g. a special service) */}
                            {b.missingLines?.length > 0 && (
                              <div className="mt-1 text-[11px] text-amber-700" title={b.missingLines.map((m) => m.name).join(', ')}>
                                Not booked: {b.missingLines.slice(0, 2).map((m) => m.name).join(', ')}{b.missingLines.length > 2 ? ` +${b.missingLines.length - 2}` : ''}
                              </div>
                            )}
                          </div>
                        )
                        : <span className="rounded border border-green-300 bg-green-50 px-2 py-0.5 text-xs font-semibold text-green-700">In sync</span>}
                    </td>
                    <td data-th="Operations" className="px-4 py-3">
                      {b.operationsCount === 0 ? (
                        <Minus size={14} className="text-slate-300" />
                      ) : b.operationsReady ? (
                        <Check size={16} className="text-green-600" />
                      ) : (
                        <span className="rounded border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-semibold text-amber-700">Pending</span>
                      )}
                    </td>
                    <td data-th="Last Change" className="px-4 py-3 text-slate-500">{b.lastChange ? `on ${format(new Date(b.lastChange), 'd MMM, yyyy')}` : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {meta && <Pagination page={meta.page} totalPages={meta.totalPages} onChange={setPage} />}
        </div>
      </div>
    </div>
  );
}
