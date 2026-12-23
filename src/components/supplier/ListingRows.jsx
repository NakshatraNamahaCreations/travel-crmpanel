import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, ImageOff } from 'lucide-react';
import StarRating from '../ui/StarRating.jsx';
import { StatusPill, inr } from './SupplierFields.jsx';

// Table rows for supplier hotels and vehicles, shared by the owner's Hotels & Transport page
// and the companies' Marketplace page. Click a row to open rooms and prices, or routes.

export const VEHICLE_LABEL = { car: 'Car', suv: 'SUV', tempo: 'Tempo Traveller', bus: 'Bus', other: 'Other' };

export const lowestRoomPrice = (rooms = []) => {
  const prices = rooms.map((r) => r.basePrice).filter((p) => p != null);
  return prices.length ? Math.min(...prices) : null;
};

export function OwnerSupplierCell({ s, approved }) {
  if (!s) return <span className="text-slate-400">—</span>;
  return (
    <div>
      <Link to={`/owner/suppliers/${s._id}`} className="link">{s.businessName}</Link>
      <p className="text-xs text-slate-500">{s.contactName}{s.phone ? ` · ${s.phone}` : ''}</p>
      {!approved && <p className="text-[11px] text-amber-700">Supplier not approved — not shown to companies</p>}
    </div>
  );
}

// Meal plans a hotel sells, read from its room prices (EP = room only).
export const mealPlansOf = (rooms = []) => {
  const live = rooms.filter((r) => r.status !== 'inactive');
  return [['EP', 'basePrice'], ['CP', 'cpPrice'], ['MAP', 'mapPrice'], ['AP', 'apPrice']]
    .filter(([, k]) => live.some((r) => r[k] != null && r[k] !== ''))
    .map(([label]) => label);
};

const hrs = (t) => (t ? `${t} hrs` : '—');

/** Photo thumbnail beside a name, the same as the CRM's Hotels list. */
export function Thumb({ src, icon: Icon = ImageOff }) {
  return src ? (
    <img src={src} alt="" className="h-11 w-16 flex-shrink-0 rounded-lg border border-slate-200 object-cover"
      onError={(e) => { e.currentTarget.style.display = 'none'; }} />
  ) : (
    <div className="flex h-11 w-16 flex-shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-300">
      <Icon size={16} />
    </div>
  );
}

/** Header row for HotelRows. Pass the same flags as the rows. */
export function HotelHead({ supplier = true, status = true }) {
  const th = 'whitespace-nowrap px-4 py-3';
  return (
    <tr>
      <th className={th}>Name</th>
      <th className={th}>Meal Plans</th>
      <th className={th}>Room Type</th>
      <th className={th}>Check-In/Out</th>
      <th className={th}>Child EB Age</th>
      <th className={th}>Payment Preference</th>
      {supplier && <th className={th}>Supplier</th>}
      <th className={th}>Price</th>
      {status && <th className={th}>Status</th>}
    </tr>
  );
}
export const hotelColCount = ({ supplier = true, status = true } = {}) => 7 + (supplier ? 1 : 0) + (status ? 1 : 0);

/**
 * One hotel in the CRM Hotels-list style. Click the row to open room types and prices.
 * `supplierCell` null hides the Supplier column; `nameTo` makes the name a link (e.g. edit page).
 */
export function HotelRows({ h, open, toggle, supplierCell, showStatus = true, nameTo }) {
  const rooms = h.rooms || [];
  const meals = mealPlansOf(rooms);
  const from = lowestRoomPrice(rooms.filter((r) => r.status !== 'inactive'));
  const withSupplier = supplierCell !== null && supplierCell !== undefined;
  const cols = hotelColCount({ supplier: withSupplier, status: showStatus });
  const td = 'px-4 py-3 align-top';
  return (
    <Fragment>
      <tr className="cursor-pointer hover:bg-slate-50/60" onClick={toggle}>
        <td className={td}>
          <div className="flex items-center gap-3">
            <Thumb src={h.photos?.[0]} />
            <div>
              {nameTo ? (
                <Link to={nameTo} onClick={(e) => e.stopPropagation()} className="font-semibold text-brand-600 hover:underline">{h.name}</Link>
              ) : (
                <span className="font-semibold text-brand-600">{h.name}</span>
              )}
              <div className="flex items-center gap-1 text-xs text-gray-500">
                {h.city || '—'} {h.starRating > 0 && <StarRating value={h.starRating} size={11} />}
              </div>
              <span className="mt-0.5 flex items-center gap-0.5 text-[11px] text-slate-400">
                {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />} {open ? 'Hide rooms' : 'Rooms & prices'}
              </span>
            </div>
          </div>
        </td>
        <td className={`${td} whitespace-nowrap text-gray-600`}>{meals.join(' • ') || '—'}</td>
        <td className={`${td} text-gray-600`}>
          {rooms.slice(0, 2).map((r) => <div key={r._id || r.name}>{r.name}</div>)}
          {rooms.length > 2 && <span className="text-xs text-brand-600">+{rooms.length - 2} more</span>}
          {rooms.length === 0 && '—'}
        </td>
        <td className={`${td} whitespace-nowrap text-gray-600`}>{hrs(h.checkInTime)} - {hrs(h.checkOutTime)}</td>
        <td className={`${td} whitespace-nowrap text-gray-600`}>{h.childEbAge?.from ?? 6}-{h.childEbAge?.to ?? 12}yo</td>
        <td className={`${td} text-gray-400`}>{h.paymentPreference || 'N/A'}</td>
        {withSupplier && <td className={td} onClick={(e) => e.stopPropagation()}>{supplierCell}</td>}
        <td className={`${td} whitespace-nowrap text-slate-700`}>{from != null ? <>from {inr(from)}<p className="text-xs text-slate-500">per night</p></> : '—'}</td>
        {showStatus && <td className={td}><StatusPill status={h.status} /></td>}
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan={cols} className="px-4 py-3">
            {h.address && <p className="mb-2 text-[13px] text-slate-600">{[h.address, h.city, h.state].filter(Boolean).join(', ')}</p>}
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

/** Header row for VehicleRows. Pass the same flags as the rows. */
export function VehicleHead({ supplier = true, status = true }) {
  const th = 'px-4 py-3';
  return (
    <tr>
      <th className={th}>Name</th>
      <th className={th}>Base City / Covers</th>
      <th className={th}>Seats</th>
      <th className={th}>Price</th>
      <th className={th}>Routes</th>
      {supplier && <th className={th}>Supplier</th>}
      {status && <th className={th}>Status</th>}
    </tr>
  );
}
export const vehicleColCount = ({ supplier = true, status = true } = {}) => 5 + (supplier ? 1 : 0) + (status ? 1 : 0);

export function VehicleRows({ v, open, toggle, supplierCell, showStatus = true, nameTo }) {
  const p = v.pricing || {};
  const withSupplier = supplierCell !== null && supplierCell !== undefined;
  const cols = vehicleColCount({ supplier: withSupplier, status: showStatus });
  const td = 'px-4 py-3 align-top';
  return (
    <Fragment>
      <tr className="cursor-pointer hover:bg-slate-50/60" onClick={toggle}>
        <td className={td}>
          <div className="flex items-center gap-3">
            <Thumb src={v.photos?.[0]} />
            <div>
              {nameTo ? (
                <Link to={nameTo} onClick={(e) => e.stopPropagation()} className="font-semibold text-brand-600 hover:underline">{v.model}</Link>
              ) : (
                <span className="font-semibold text-brand-600">{v.model}</span>
              )}
              <div className="text-xs text-gray-500">{VEHICLE_LABEL[v.vehicleType] || v.vehicleType} · {v.registrationNumber}</div>
              <span className="mt-0.5 flex items-center gap-0.5 text-[11px] text-slate-400">
                {open ? <ChevronDown size={12} /> : <ChevronRight size={12} />} {open ? 'Hide routes' : 'Route prices'}
              </span>
            </div>
          </div>
        </td>
        <td className={`${td} text-gray-600`}>{v.baseCity || '—'}{v.citiesCovered?.length > 0 && <p className="text-xs text-gray-500">Covers {v.citiesCovered.join(', ')}</p>}</td>
        <td className={`${td} text-gray-600`}>{v.seats} seats<p className="text-xs text-gray-500">{v.ac ? 'AC' : 'Non-AC'}</p></td>
        <td className={`${td} text-slate-700`}>
          {p.perDay != null ? <p>{inr(p.perDay)} / day</p> : null}
          {p.perKm != null ? <p className="text-xs text-slate-500">{inr(p.perKm)} / km{p.minKmPerDay ? ` · min ${p.minKmPerDay} km/day` : ''}</p> : null}
          {p.perDay == null && p.perKm == null && '—'}
        </td>
        <td className={`${td} text-gray-600`}>{v.routes?.length ? `${v.routes.length} route${v.routes.length === 1 ? '' : 's'}` : '—'}</td>
        {withSupplier && <td className={td} onClick={(e) => e.stopPropagation()}>{supplierCell}</td>}
        {showStatus && <td className={td}><StatusPill status={v.status} /></td>}
      </tr>
      {open && (
        <tr className="bg-slate-50/60">
          <td colSpan={cols} className="px-4 py-3 text-[13px]">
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

