import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bus, MapPin, Plus, Snowflake, Users } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { StatusPill, inr } from '../../components/supplier/SupplierFields.jsx';

export const VEHICLE_TYPE_LABEL = { car: 'Car / Sedan', suv: 'SUV', tempo: 'Tempo Traveller', bus: 'Bus', other: 'Other' };

export default function SupplierVehiclesPage() {
  const { data: list = [], isLoading } = useQuery({ queryKey: ['supplier-vehicles'], queryFn: supplierApi.vehicles });

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">My Vehicles</h1>
          <p className="mt-1 text-[13px] text-slate-500">Add your vehicles with prices, routes and the dates they are not free.</p>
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
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((v) => (
            <Link key={v._id} to={`/supplier/vehicles/${v._id}`} className="card card-flush card-interactive overflow-hidden">
              <div className="h-32 bg-slate-100">
                {v.photos?.[0]
                  ? <img src={v.photos[0]} alt="" className="h-full w-full object-cover" />
                  : <div className="flex h-full items-center justify-center text-slate-300"><Bus size={36} /></div>}
              </div>
              <div className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold text-slate-900">{v.model}</p>
                    <p className="text-xs text-slate-500">{VEHICLE_TYPE_LABEL[v.vehicleType]} · {v.registrationNumber}</p>
                  </div>
                  <StatusPill status={v.status} />
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
                  <span className="flex items-center gap-1"><Users size={12} /> {v.seats} seats</span>
                  <span className="flex items-center gap-1"><Snowflake size={12} /> {v.ac ? 'AC' : 'Non-AC'}</span>
                  {v.baseCity && <span className="flex items-center gap-1"><MapPin size={12} /> {v.baseCity}</span>}
                </p>
                <p className="mt-2 text-[13px] text-slate-700">
                  {v.pricing?.perDay != null && <><b>{inr(v.pricing.perDay)}</b>/day </>}
                  {v.pricing?.perKm != null && <> · {inr(v.pricing.perKm)}/km</>}
                  {v.routes?.length > 0 && <span className="text-slate-500"> · {v.routes.length} route price{v.routes.length === 1 ? '' : 's'}</span>}
                </p>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
