import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Hotel, MapPin, Plus, Star } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { StatusPill, inr } from '../../components/supplier/SupplierFields.jsx';

export default function SupplierHotelsPage() {
  const { data: hotels = [], isLoading } = useQuery({ queryKey: ['supplier-hotels'], queryFn: supplierApi.hotels });

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">My Hotels</h1>
          <p className="mt-1 text-[13px] text-slate-500">Add your hotels, room types, prices and free rooms.</p>
        </div>
        <Link to="/supplier/hotels/new" className="btn-primary"><Plus size={15} /> Add hotel</Link>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : hotels.length === 0 ? (
        <div className="card py-12 text-center">
          <Hotel size={32} className="mx-auto text-slate-300" />
          <p className="mt-2 font-semibold text-slate-800">No hotels yet</p>
          <p className="text-[13px] text-slate-500">Add your first hotel to start getting bookings.</p>
          <Link to="/supplier/hotels/new" className="btn-primary mt-4"><Plus size={15} /> Add hotel</Link>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {hotels.map((h) => {
            const from = h.rooms?.length ? Math.min(...h.rooms.map((r) => r.basePrice || 0)) : null;
            return (
              <Link key={h._id} to={`/supplier/hotels/${h._id}`} className="card card-flush card-interactive overflow-hidden">
                <div className="h-36 bg-slate-100">
                  {h.photos?.[0]
                    ? <img src={h.photos[0]} alt="" className="h-full w-full object-cover" />
                    : <div className="flex h-full items-center justify-center text-slate-300"><Hotel size={36} /></div>}
                </div>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-slate-900">{h.name}</p>
                    <StatusPill status={h.status} />
                  </div>
                  <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                    <MapPin size={12} /> {[h.city, h.state].filter(Boolean).join(', ')}
                    {h.starRating > 0 && <span className="ml-2 flex items-center gap-0.5 text-amber-500"><Star size={12} fill="currentColor" /> {h.starRating}</span>}
                  </p>
                  <p className="mt-2 text-[13px] text-slate-600">
                    {h.rooms?.length || 0} room type{h.rooms?.length === 1 ? '' : 's'}
                    {from != null && <> · from <b>{inr(from)}</b>/night</>}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
