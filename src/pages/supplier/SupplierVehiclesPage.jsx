import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bus, Plus } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { VehicleHead, VehicleRows } from '../../components/supplier/ListingRows.jsx';

export const VEHICLE_TYPE_LABEL = { car: 'Car / Sedan', suv: 'SUV', tempo: 'Tempo Traveller', bus: 'Bus', other: 'Other' };

// The supplier's own vehicles, in the same table layout as the CRM's lists.
export default function SupplierVehiclesPage() {
  const { data: list = [], isLoading } = useQuery({ queryKey: ['supplier-vehicles'], queryFn: supplierApi.vehicles });
  const [openId, setOpenId] = useState(null);

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">My Vehicles</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {list.length ? `Showing ${list.length} vehicle${list.length === 1 ? '' : 's'}. Click a name to edit it, or a row to see route prices.` : 'Add your vehicles with prices, routes and the dates they are not free.'}
          </p>
        </div>
        <Link to="/supplier/vehicles/new" className="btn-primary"><Plus size={15} /> Add vehicle</Link>
      </div>

      {isLoading ? (
        <p className="text-sm text-slate-500">Loading…</p>
      ) : list.length === 0 ? (
        <div className="card py-12 text-center">
          <Bus size={32} className="mx-auto text-slate-300" />
          <p className="mt-2 font-semibold text-slate-800">No vehicles yet</p>
          <p className="text-[13px] text-slate-500">Add your first vehicle to start getting bookings.</p>
          <Link to="/supplier/vehicles/new" className="btn-primary mt-4"><Plus size={15} /> Add vehicle</Link>
        </div>
      ) : (
        <div className="card card-flush overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-[13px]">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <VehicleHead supplier={false} />
            </thead>
            <tbody className="divide-y divide-slate-100">
              {list.map((v) => (
                <VehicleRows key={v._id} v={v} supplierCell={null} nameTo={`/supplier/vehicles/${v._id}`}
                  open={openId === v._id} toggle={() => setOpenId((id) => (id === v._id ? null : v._id))} />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
