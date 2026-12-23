import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Bus, Hotel, Search } from 'lucide-react';
import { ownerSuppliersApi } from '../../api/supplier.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { HotelRows, VehicleRows, HotelHead, VehicleHead, hotelColCount, vehicleColCount, OwnerSupplierCell } from '../../components/supplier/ListingRows.jsx';

// Owner panel: every hotel and vehicle that marketplace suppliers have added.
// Read-only — suppliers edit their own listings; the owner approves or blocks the supplier.

const STATUS_TABS = [['', 'All'], ['active', 'Live'], ['draft', 'Draft'], ['inactive', 'Hidden']];
export default function MarketplaceListingsPage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') === 'vehicle' ? 'vehicle' : 'hotel';
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const q = useDebounced(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['owner-listings', kind, status, q, page],
    queryFn: () => ownerSuppliersApi.listings({ kind, status: status || undefined, search: q || undefined, page, limit: 20 }),
    placeholderData: keepPreviousData,
  });
  const rows = data?.listings || [];
  const summary = data?.summary;
  const meta = data?.meta;
  const counts = kind === 'vehicle' ? summary?.vehicles : summary?.hotels;

  const switchKind = (k) => { setParams(k === 'vehicle' ? { kind: 'vehicle' } : {}); setStatus(''); setPage(1); setOpenId(null); };

  const cols = kind === 'vehicle' ? vehicleColCount({ status: true }) : hotelColCount({ status: true });

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-h1 text-slate-900">Hotels &amp; Transport</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Every hotel and vehicle added by marketplace suppliers. Only <b>Live</b> listings from <b>approved</b> suppliers will be offered to companies. Click a row to see rooms, prices and routes.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          <button onClick={() => switchKind('hotel')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${kind === 'hotel' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
            <Hotel size={14} /> Hotels <span className="text-xs text-slate-400">{summary?.hotels?.total ?? 0}</span>
          </button>
          <button onClick={() => switchKind('vehicle')}
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${kind === 'vehicle' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
            <Bus size={14} /> Transport <span className="text-xs text-slate-400">{summary?.vehicles?.total ?? 0}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {STATUS_TABS.map(([k, label]) => (
            <button key={k || 'all'} onClick={() => { setStatus(k); setPage(1); }}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${status === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
              {label} <span className="ml-1 text-xs text-slate-400">{k ? counts?.[k] ?? 0 : counts?.total ?? 0}</span>
            </button>
          ))}
        </div>
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8" placeholder={kind === 'vehicle' ? 'Search model, number, city, supplier' : 'Search hotel, city, supplier'}
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <div className="card card-flush overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-[13px]">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {kind === 'vehicle' ? <VehicleHead status={true} /> : <HotelHead status={true} />}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && <tr><td colSpan={cols} className="px-4 py-8 text-center text-slate-500">Loading…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={cols} className="px-4 py-10 text-center text-slate-500">
                {kind === 'vehicle' ? 'No vehicles here yet. Transport suppliers add them from their own login.' : 'No hotels here yet. Hotel suppliers add them from their own login.'}
              </td></tr>
            )}
            {rows.map((r) => {
              const toggle = () => setOpenId((id) => (id === r._id ? null : r._id));
              return kind === 'vehicle'
                ? <VehicleRows key={r._id} v={r} open={openId === r._id} toggle={toggle} supplierCell={<OwnerSupplierCell s={r.supplier} approved={r.supplierApproved} />} />
                : <HotelRows key={r._id} h={r} open={openId === r._id} toggle={toggle} supplierCell={<OwnerSupplierCell s={r.supplier} approved={r.supplierApproved} />} />;
            })}
          </tbody>
        </table>
      </div>

      {meta && meta.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-[13px]">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-slate-500">Page {meta.page} of {meta.totalPages}</span>
          <button className="btn-secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
