import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Bus, Hotel, Mail, Phone, Search } from 'lucide-react';
import { marketplaceApi } from '../../api/supplier.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { HotelRows, VehicleRows, HotelHead, VehicleHead, hotelColCount, vehicleColCount } from '../../components/supplier/ListingRows.jsx';

// Company CRM: hotels and vehicles from Supplier Marketplace suppliers. The same list shows in
// every company — only live listings from suppliers the platform has approved.

function ContactCell({ s }) {
  if (!s) return <span className="text-slate-400">—</span>;
  return (
    <div>
      <p className="font-medium text-slate-800">{s.businessName}</p>
      <p className="text-xs text-slate-500">{s.contactName}</p>
      {s.phone && <a href={`tel:${s.phone}`} className="flex items-center gap-1 text-xs text-brand-700 hover:underline"><Phone size={11} /> {s.phone}</a>}
      {s.email && <a href={`mailto:${s.email}`} className="flex items-center gap-1 text-xs text-brand-700 hover:underline"><Mail size={11} /> {s.email}</a>}
    </div>
  );
}

export default function MarketplacePage() {
  const [params, setParams] = useSearchParams();
  const kind = params.get('kind') === 'vehicle' ? 'vehicle' : 'hotel';
  const [city, setCity] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [openId, setOpenId] = useState(null);
  const q = useDebounced(search, 300);

  const { data, isLoading, error } = useQuery({
    queryKey: ['marketplace', kind, city, q, page],
    queryFn: () => (kind === 'vehicle' ? marketplaceApi.vehicles : marketplaceApi.hotels)({ city: city || undefined, search: q || undefined, page, limit: 20 }),
    placeholderData: keepPreviousData,
    retry: false,
  });
  const rows = (kind === 'vehicle' ? data?.vehicles : data?.hotels) || [];
  const cities = data?.cities || [];
  const meta = data?.meta;
  const switchKind = (k) => { setParams(k === 'vehicle' ? { kind: 'vehicle' } : {}); setCity(''); setPage(1); setOpenId(null); };
  const tab = (k) => `flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${kind === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`;

  const cols = kind === 'vehicle' ? vehicleColCount({ status: false }) : hotelColCount({ status: false });

  return (
    <div>
      <div className="mb-5">
        <h1 className="text-h1 text-slate-900">Marketplace</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Hotels and cabs listed by verified suppliers. Click a row to see room types and meal-plan prices, or route prices. Call or email the supplier to book.
        </p>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex gap-1 rounded-xl bg-slate-100 p-1">
          <button onClick={() => switchKind('hotel')} className={tab('hotel')}><Hotel size={14} /> Hotels</button>
          <button onClick={() => switchKind('vehicle')} className={tab('vehicle')}><Bus size={14} /> Transport</button>
        </div>
        <select className="input w-auto" aria-label="City" value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }}>
          <option value="">All cities</option>
          {cities.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8" placeholder={kind === 'vehicle' ? 'Search model, city, route, supplier' : 'Search hotel, city, supplier'}
            value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <div className="card card-flush overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-[13px]">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {kind === 'vehicle' ? <VehicleHead status={false} /> : <HotelHead status={false} />}
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && <tr><td colSpan={cols} className="px-4 py-8 text-center text-slate-500">Loading…</td></tr>}
            {!isLoading && error && (
              <tr><td colSpan={cols} className="px-4 py-10 text-center text-slate-500">
                {error.response?.status === 403 ? `Your plan doesn't include ${kind === 'vehicle' ? 'Transport' : 'Hotels'}.` : 'Couldn’t load the marketplace. Please try again.'}
              </td></tr>
            )}
            {!isLoading && !error && rows.length === 0 && (
              <tr><td colSpan={cols} className="px-4 py-10 text-center text-slate-500">
                {city || q ? 'Nothing matches this search.' : kind === 'vehicle' ? 'No cabs listed yet.' : 'No hotels listed yet.'}
              </td></tr>
            )}
            {rows.map((r) => {
              const toggle = () => setOpenId((id) => (id === r._id ? null : r._id));
              const cell = <ContactCell s={r.supplier} />;
              return kind === 'vehicle'
                ? <VehicleRows key={r._id} v={r} open={openId === r._id} toggle={toggle} supplierCell={cell} showStatus={false} />
                : <HotelRows key={r._id} h={r} open={openId === r._id} toggle={toggle} supplierCell={cell} showStatus={false} />;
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
