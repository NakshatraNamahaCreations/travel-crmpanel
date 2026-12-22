import { Fragment, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Bus, ChevronDown, ChevronRight, Hotel, Search, Star } from 'lucide-react';
import { ownerSuppliersApi } from '../../api/supplier.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { StatusPill, fmtDate, inr } from '../../components/supplier/SupplierFields.jsx';

// Owner panel: every hotel and vehicle that marketplace suppliers have added.
// Read-only — suppliers edit their own listings; the owner approves or blocks the supplier.

const STATUS_TABS = [['', 'All'], ['active', 'Live'], ['draft', 'Draft'], ['inactive', 'Hidden']];
const VEHICLE_LABEL = { car: 'Car', suv: 'SUV', tempo: 'Tempo Traveller', bus: 'Bus', other: 'Other' };

const lowestRoomPrice = (rooms = []) => {
  const prices = rooms.map((r) => r.basePrice).filter((p) => p != null);
  return prices.length ? Math.min(...prices) : null;
};

function SupplierCell({ s, approved }) {
  if (!s) return <span className="text-slate-400">—</span>;
  return (
    <div>
      <Link to={`/owner/suppliers/${s._id}`} className="link">{s.businessName}</Link>
      <p className="text-xs text-slate-500">{s.contactName}{s.phone ? ` · ${s.phone}` : ''}</p>
      {!approved && <p className="text-[11px] text-amber-700">Supplier not approved — not shown to companies</p>}
    </div>
  );
}

function HotelRows({ h, open, toggle }) {
  const rooms = h.rooms || [];
  const totalRooms = rooms.reduce((a, r) => a + (Number(r.totalRooms) || 0), 0);
  return (
    <Fragment>
      <tr className="cursor-pointer hover:bg-slate-50/60" onClick={toggle}>
        <td className="px-4 py-3">
          <div className="flex items-start gap-2">
            {open ? <ChevronDown size={15} className="mt-0.5 text-slate-400" /> : <ChevronRight size={15} className="mt-0.5 text-slate-400" />}
            <div>
              <p className="font-medium text-slate-900">{h.name}</p>
              {h.starRating > 0 && (
                <p className="flex items-center gap-0.5 text-xs text-amber-600">
                  {h.starRating} <Star size={11} className="fill-amber-500 text-amber-500" />
                </p>
              )}
            </div>
          </div>
        </td>
        <td className="px-4 py-3 text-slate-700">{[h.city, h.state].filter(Boolean).join(', ')}</td>
        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><SupplierCell s={h.supplier} approved={h.supplierApproved} /></td>
        <td className="px-4 py-3 text-slate-700">{rooms.length} type{rooms.length === 1 ? '' : 's'}<p className="text-xs text-slate-500">{totalRooms} rooms</p></td>
        <td className="px-4 py-3 text-slate-700">{lowestRoomPrice(rooms) != null ? <>from {inr(lowestRoomPrice(rooms))}<p className="text-xs text-slate-500">per night</p></> : '—'}</td>
        <td className="px-4 py-3 text-slate-600">{fmtDate(h.updatedAt)}</td>
        <td className="px-4 py-3"><StatusPill status={h.status} /></td>
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan={7} className="px-4 py-3">
            {h.address && <p className="mb-2 text-[13px] text-slate-600">{h.address}</p>}
            {(h.checkInTime || h.checkOutTime) && (
              <p className="mb-2 text-xs text-slate-500">Check-in {h.checkInTime || '—'} · Check-out {h.checkOutTime || '—'}</p>
            )}
            {h.amenities?.length > 0 && <p className="mb-3 text-xs text-slate-500">Amenities: {h.amenities.join(', ')}</p>}
            {rooms.length === 0 ? (
              <p className="text-[13px] text-slate-500">No room types added yet.</p>
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full min-w-[640px] text-left text-[12.5px]">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-3 py-2">Room type</th>
                      <th className="px-3 py-2">Rooms</th>
                      <th className="px-3 py-2">Guests</th>
                      <th className="px-3 py-2">Room only</th>
                      <th className="px-3 py-2">CP</th>
                      <th className="px-3 py-2">MAP</th>
                      <th className="px-3 py-2">AP</th>
                      <th className="px-3 py-2">Seasons</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rooms.map((r) => (
                      <tr key={r._id}>
                        <td className="px-3 py-2 font-medium text-slate-800">{r.name}{r.status === 'inactive' && <span className="ml-1 text-[11px] text-amber-700">(hidden)</span>}</td>
                        <td className="px-3 py-2">{r.totalRooms ?? '—'}</td>
                        <td className="px-3 py-2">{r.maxAdults ?? '—'} adults{r.maxChildren ? ` + ${r.maxChildren} child` : ''}</td>
                        <td className="px-3 py-2">{inr(r.basePrice)}</td>
                        <td className="px-3 py-2">{inr(r.cpPrice)}</td>
                        <td className="px-3 py-2">{inr(r.mapPrice)}</td>
                        <td className="px-3 py-2">{inr(r.apPrice)}</td>
                        <td className="px-3 py-2 text-slate-600">
                          {r.seasons?.length ? r.seasons.map((s) => `${s.name || 'Season'} ${s.from}–${s.to}: ${inr(s.price)}`).join('; ') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

function VehicleRows({ v, open, toggle }) {
  const p = v.pricing || {};
  return (
    <Fragment>
      <tr className="cursor-pointer hover:bg-slate-50/60" onClick={toggle}>
        <td className="px-4 py-3">
          <div className="flex items-start gap-2">
            {open ? <ChevronDown size={15} className="mt-0.5 text-slate-400" /> : <ChevronRight size={15} className="mt-0.5 text-slate-400" />}
            <div>
              <p className="font-medium text-slate-900">{v.model}</p>
              <p className="text-xs text-slate-500">{VEHICLE_LABEL[v.vehicleType] || v.vehicleType} · {v.registrationNumber}</p>
            </div>
          </div>
        </td>
        <td className="px-4 py-3 text-slate-700">{v.baseCity || '—'}{v.citiesCovered?.length > 0 && <p className="text-xs text-slate-500">Covers {v.citiesCovered.join(', ')}</p>}</td>
        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}><SupplierCell s={v.supplier} approved={v.supplierApproved} /></td>
        <td className="px-4 py-3 text-slate-700">{v.seats} seats<p className="text-xs text-slate-500">{v.ac ? 'AC' : 'Non-AC'}</p></td>
        <td className="px-4 py-3 text-slate-700">
          {p.perDay != null ? <p>{inr(p.perDay)} / day</p> : null}
          {p.perKm != null ? <p className="text-xs text-slate-500">{inr(p.perKm)} / km{p.minKmPerDay ? ` · min ${p.minKmPerDay} km/day` : ''}</p> : null}
          {p.perDay == null && p.perKm == null && (v.routes?.length ? `${v.routes.length} route price${v.routes.length === 1 ? '' : 's'}` : '—')}
        </td>
        <td className="px-4 py-3 text-slate-600">{fmtDate(v.updatedAt)}</td>
        <td className="px-4 py-3"><StatusPill status={v.status} /></td>
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan={7} className="px-4 py-3 text-[13px]">
            {(v.driverName || v.driverPhone) && <p className="mb-2 text-slate-600">Driver: {[v.driverName, v.driverPhone].filter(Boolean).join(' · ')}</p>}
            {v.routes?.length ? (
              <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
                <table className="w-full min-w-[480px] text-left text-[12.5px]">
                  <thead className="bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    <tr><th className="px-3 py-2">From</th><th className="px-3 py-2">To</th><th className="px-3 py-2">Price</th><th className="px-3 py-2">Notes</th></tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {v.routes.map((r) => (
                      <tr key={r._id}><td className="px-3 py-2">{r.from}</td><td className="px-3 py-2">{r.to}</td><td className="px-3 py-2">{inr(r.price)}</td><td className="px-3 py-2 text-slate-600">{r.notes || '—'}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-slate-500">No route prices added.</p>
            )}
          </td>
        </tr>
      )}
    </Fragment>
  );
}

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
        <table className="w-full min-w-[900px] text-left text-[13px]">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">{kind === 'vehicle' ? 'Vehicle' : 'Hotel'}</th>
              <th className="px-4 py-3">{kind === 'vehicle' ? 'Base city' : 'City'}</th>
              <th className="px-4 py-3">Supplier</th>
              <th className="px-4 py-3">{kind === 'vehicle' ? 'Seats' : 'Rooms'}</th>
              <th className="px-4 py-3">Price</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-500">Loading…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-500">
                {kind === 'vehicle' ? 'No vehicles here yet. Transport suppliers add them from their own login.' : 'No hotels here yet. Hotel suppliers add them from their own login.'}
              </td></tr>
            )}
            {rows.map((r) => {
              const toggle = () => setOpenId((id) => (id === r._id ? null : r._id));
              return kind === 'vehicle'
                ? <VehicleRows key={r._id} v={r} open={openId === r._id} toggle={toggle} />
                : <HotelRows key={r._id} h={r} open={openId === r._id} toggle={toggle} />;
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
