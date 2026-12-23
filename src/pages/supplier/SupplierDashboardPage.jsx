import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { BedDouble, Bus, CalendarClock, Hotel, IndianRupee, Plus, CheckCircle2 } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { useSupplierAuth } from '../../store/SupplierAuthContext.jsx';
import { StatusPill, inr } from '../../components/supplier/SupplierFields.jsx';

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="card flex items-center gap-3">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-brand-50 text-brand-600"><Icon size={19} /></span>
      <div>
        <p className="stat">{value}</p>
        <p className="text-xs text-slate-500">{label}{sub ? ` · ${sub}` : ''}</p>
      </div>
    </div>
  );
}

export default function SupplierDashboardPage() {
  const { supplier, isHotel } = useSupplierAuth();
  const { data, isLoading } = useQuery({ queryKey: ['supplier-dashboard'], queryFn: supplierApi.dashboard });
  const c = data?.counts || {};
  const empty = isHotel ? !c.hotels : !c.vehicles;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">Welcome, {supplier?.contactName?.split(' ')[0] || 'there'}</h1>
          <p className="mt-1 flex items-center gap-2 text-[13px] text-slate-500">
            {supplier?.businessName} <StatusPill status={supplier?.status} />
          </p>
        </div>
        <Link to={isHotel ? '/supplier/hotels/new' : '/supplier/vehicles/new'} className="btn-primary">
          <Plus size={15} /> {isHotel ? 'Add hotel' : 'Add vehicle'}
        </Link>
      </div>

      {supplier?.status === 'approved' && (
        <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-[13px] text-emerald-800">
          <CheckCircle2 size={18} className="mt-0.5 shrink-0" />
          <p>Your account is approved. {isHotel ? 'Hotels' : 'Vehicles'} you mark as <b>Live</b> will be shown to travel agents.</p>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {isHotel ? (
          <>
            <Stat icon={Hotel} label="Hotels" value={isLoading ? '…' : c.hotels || 0} sub={`${c.liveHotels || 0} live`} />
            <Stat icon={BedDouble} label="Room types" value={isLoading ? '…' : c.roomTypes || 0} />
            <Stat icon={BedDouble} label="Total rooms" value={isLoading ? '…' : c.rooms || 0} />
          </>
        ) : (
          <>
            <Stat icon={Bus} label="Vehicles" value={isLoading ? '…' : c.vehicles || 0} />
            <Stat icon={Bus} label="Live vehicles" value={isLoading ? '…' : c.liveVehicles || 0} />
          </>
        )}
      </div>

      {empty && !isLoading && (
        <div className="card border-dashed text-center">
          <p className="font-semibold text-slate-800">{isHotel ? 'Add your first hotel' : 'Add your first vehicle'}</p>
          <p className="mt-1 text-[13px] text-slate-500">
            {isHotel ? 'Add the hotel, then its room types, prices and free rooms.' : 'Add the vehicle with its prices, routes and the dates it is not free.'}
          </p>
          <Link to={isHotel ? '/supplier/hotels/new' : '/supplier/vehicles/new'} className="btn-primary mt-4">
            <Plus size={15} /> {isHotel ? 'Add hotel' : 'Add vehicle'}
          </Link>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900"><CalendarClock size={17} className="text-brand-600" /> Upcoming bookings</h2>
          <div className="mt-4 rounded-xl bg-slate-50 px-4 py-8 text-center text-[13px] text-slate-500">
            No bookings yet. Bookings from travel agents will appear here.
          </div>
        </div>
        <div className="card">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900"><IndianRupee size={17} className="text-brand-600" /> Money due / paid</h2>
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="rounded-xl bg-amber-50 p-4">
              <p className="text-xs text-amber-700">Due to you</p>
              <p className="stat mt-1">{inr(data?.money?.due || 0)}</p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-4">
              <p className="text-xs text-emerald-700">Paid to you</p>
              <p className="stat mt-1">{inr(data?.money?.paid || 0)}</p>
            </div>
          </div>
          <p className="mt-3 text-xs text-slate-500">Payments for bookings from travel agents will appear here.</p>
        </div>
      </div>
    </div>
  );
}
