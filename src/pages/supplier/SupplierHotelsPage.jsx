import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Hotel, Plus } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { HotelHead, HotelRows } from '../../components/supplier/ListingRows.jsx';

// The supplier's own hotels, in the same table layout as the CRM's Hotels list.
export default function SupplierHotelsPage() {
  const { data: hotels = [], isLoading } = useQuery({ queryKey: ['supplier-hotels'], queryFn: supplierApi.hotels });
  const [openId, setOpenId] = useState(null);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">My Hotels</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {hotels.length ? `Showing ${hotels.length} hotel${hotels.length === 1 ? '' : 's'}. Click a name to edit it, or a row to see room prices.` : 'Add your hotels, room types, prices and free rooms.'}
          </p>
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
        <div className="card card-flush overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-[13px]">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <HotelHead supplier={false} />
            </thead>
            <tbody className="divide-y divide-slate-100">
              {hotels.map((h) => (
                <HotelRows key={h._id} h={h} supplierCell={null} nameTo={`/supplier/hotels/${h._id}`}
                  open={openId === h._id} toggle={() => setOpenId((id) => (id === h._id ? null : h._id))} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
