import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, BedDouble, CalendarDays, Eye, EyeOff, Info, Loader2, Pencil, Plus, Rocket, Trash2, Users } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import {
  Field, PhotosField, CancellationEditor, cleanCancellation, ChipsInput, StatusPill, inr,
} from '../../components/supplier/SupplierFields.jsx';
import RoomTypeModal from '../../components/supplier/RoomTypeModal.jsx';
import AvailabilityEditor from '../../components/supplier/AvailabilityEditor.jsx';

// Add / edit one hotel: details, room types & prices, and free rooms per date.

const AMENITIES = ['Wi-Fi', 'Parking', 'Swimming pool', 'Restaurant', 'Room service', 'AC', 'Lift', 'Power backup', 'Gym', 'Spa', 'Bonfire', 'Kids play area', 'Pet friendly'];

const EMPTY = {
  name: '', starRating: 3, address: '', city: '', state: '', pincode: '',
  location: { lat: '', lng: '', mapUrl: '' },
  description: '', photos: [], amenities: [], checkInTime: '12:00', checkOutTime: '11:00',
  childEbAge: { from: 6, to: 12 }, paymentPreference: '',
  cancellation: { freeUntilDays: 7, tiers: [{ withinDays: 7, chargePercent: 50 }, { withinDays: 2, chargePercent: 100 }], notes: '' },
  terms: '',
};

const toForm = (h) => ({
  ...EMPTY,
  ...h,
  location: { lat: h.location?.lat ?? '', lng: h.location?.lng ?? '', mapUrl: h.location?.mapUrl || '' },
  childEbAge: { from: h.childEbAge?.from ?? 6, to: h.childEbAge?.to ?? 12 },
  paymentPreference: h.paymentPreference || '',
  cancellation: { freeUntilDays: h.cancellation?.freeUntilDays ?? '', tiers: h.cancellation?.tiers || [], notes: h.cancellation?.notes || '' },
});

function DetailsForm({ initial, onSaved, isNew }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setLoc = (k) => (e) => setF((p) => ({ ...p, location: { ...p.location, [k]: e.target.value } }));

  const save = async (e) => {
    e.preventDefault();
    if (!f.name.trim()) return toast.error('Enter the hotel name');
    if (!f.city.trim()) return toast.error('Enter the city');
    if (f.childEbAge.from !== '' && f.childEbAge.to !== '' && Number(f.childEbAge.from) > Number(f.childEbAge.to)) return toast.error('Child extra-bed age: "from" must be less than "to"');
    const payload = {
      name: f.name, starRating: f.starRating, address: f.address, city: f.city, state: f.state, pincode: f.pincode,
      location: f.location, description: f.description, photos: f.photos, amenities: f.amenities,
      checkInTime: f.checkInTime, checkOutTime: f.checkOutTime, cancellation: cleanCancellation(f.cancellation), terms: f.terms,
      childEbAge: f.childEbAge, paymentPreference: f.paymentPreference,
    };
    try {
      setBusy(true);
      const saved = isNew ? await supplierApi.createHotel(payload) : await supplierApi.updateHotel(initial._id, payload);
      toast.success(isNew ? 'Hotel added. Now add its room types.' : 'Hotel saved');
      onSaved(saved);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="card space-y-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Hotel details</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Hotel name" className="sm:col-span-2"><input className="input" value={f.name} onChange={set('name')} /></Field>
          <Field label="Star rating">
            <select className="input" value={f.starRating} onChange={set('starRating')}>
              {[0, 1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n === 0 ? 'Not rated' : `${n} star`}</option>)}
            </select>
          </Field>
          <Field label="Address" className="sm:col-span-2 lg:col-span-3"><textarea className="input min-h-[60px]" value={f.address} onChange={set('address')} /></Field>
          <Field label="City"><input className="input" value={f.city} onChange={set('city')} /></Field>
          <Field label="State"><input className="input" value={f.state} onChange={set('state')} /></Field>
          <Field label="PIN code" optional><input className="input" value={f.pincode} onChange={set('pincode')} maxLength={6} /></Field>
          <Field label="Google Maps link" optional className="sm:col-span-2 lg:col-span-1"><input className="input" value={f.location.mapUrl} onChange={setLoc('mapUrl')} placeholder="https://maps.google.com/…" /></Field>
          <Field label="Latitude" optional><input className="input" value={f.location.lat} onChange={setLoc('lat')} placeholder="15.2993" /></Field>
          <Field label="Longitude" optional><input className="input" value={f.location.lng} onChange={setLoc('lng')} placeholder="74.1240" /></Field>
          <Field label="Check-in time"><input type="time" className="input" value={f.checkInTime} onChange={set('checkInTime')} /></Field>
          <Field label="Check-out time"><input type="time" className="input" value={f.checkOutTime} onChange={set('checkOutTime')} /></Field>
          <Field label="Child extra-bed age" hint="Children in this age band take an extra bed">
            <div className="flex items-center gap-2">
              <input type="number" min={0} max={17} className="input" aria-label="Child age from" value={f.childEbAge.from}
                onChange={(e) => setF((p) => ({ ...p, childEbAge: { ...p.childEbAge, from: e.target.value } }))} />
              <span className="text-slate-400">to</span>
              <input type="number" min={0} max={17} className="input" aria-label="Child age to" value={f.childEbAge.to}
                onChange={(e) => setF((p) => ({ ...p, childEbAge: { ...p.childEbAge, to: e.target.value } }))} />
              <span className="text-[13px] text-slate-500">years</span>
            </div>
          </Field>
          <Field label="Payment preference" optional className="sm:col-span-2 lg:col-span-3">
            <input className="input" list="payment-preferences" value={f.paymentPreference} onChange={set('paymentPreference')}
              placeholder="e.g. 50% advance, 50% on arrival" maxLength={200} />
            <datalist id="payment-preferences">
              <option value="100% advance" />
              <option value="50% advance, 50% on arrival" />
              <option value="25% on booking, 75% before check-in" />
              <option value="Full payment 7 days before check-in" />
              <option value="Pay at hotel" />
            </datalist>
          </Field>
          <Field label="About the hotel" optional className="sm:col-span-2 lg:col-span-3"><textarea className="input min-h-[90px]" value={f.description} onChange={set('description')} /></Field>
        </div>
        <Field label="Amenities" optional>
          <ChipsInput value={f.amenities} onChange={(amenities) => setF((p) => ({ ...p, amenities }))} placeholder="Type an amenity and press Enter" suggestions={AMENITIES} />
        </Field>
        <Field label="Hotel photos" optional>
          <PhotosField value={f.photos} onChange={(photos) => setF((p) => ({ ...p, photos }))} uploader={supplierApi.upload} />
        </Field>
      </div>

      <div className="card space-y-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Cancellation rules</h2>
        <CancellationEditor value={f.cancellation} onChange={(cancellation) => setF((p) => ({ ...p, cancellation }))} />
      </div>

      <div className="card space-y-2">
        <h2 className="text-[15px] font-semibold text-slate-900">Hotel terms & conditions</h2>
        <textarea className="input min-h-[120px]" value={f.terms} onChange={set('terms')} placeholder="e.g. Valid ID proof needed at check-in. Outside food not allowed…" />
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary px-6" disabled={busy}>
          {busy && <Loader2 size={14} className="animate-spin" />} {isNew ? 'Save and add rooms' : 'Save hotel'}
        </button>
      </div>
    </form>
  );
}

function RoomsTab({ hotel, onChange }) {
  const [editing, setEditing] = useState(null); // null | 'new' | room
  const confirm = useConfirm();
  const remove = async (room) => {
    const ok = await confirm({ title: `Delete ${room.name}?`, message: 'Its prices and saved free-room dates will be removed.', confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      onChange(await supplierApi.deleteRoom(hotel._id, room._id));
      toast.success('Room type deleted');
    } catch (err) {
      toast.error(err.message);
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-slate-500">{hotel.rooms.length} room type{hotel.rooms.length === 1 ? '' : 's'}</p>
        <button className="btn-primary" onClick={() => setEditing('new')}><Plus size={15} /> Add room type</button>
      </div>
      {hotel.rooms.length === 0 && (
        <div className="card py-10 text-center text-[13px] text-slate-500">No room types yet. Add Deluxe, Suite, etc. with their prices.</div>
      )}
      {hotel.rooms.map((r) => (
        <div key={r._id} className="card flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="h-20 w-full shrink-0 overflow-hidden rounded-lg bg-slate-100 sm:w-28">
            {r.photos?.[0] ? <img src={r.photos[0]} alt="" className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-slate-300"><BedDouble size={26} /></div>}
          </div>
          <div className="min-w-0 flex-1">
            <p className="flex items-center gap-2 font-semibold text-slate-900">{r.name} {r.status === 'inactive' && <span className="pill-warning">Hidden</span>}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-xs text-slate-500">
              <span className="flex items-center gap-1"><Users size={12} /> {r.maxAdults} adults, {r.maxChildren} children</span>
              <span>{r.totalRooms} rooms</span>
              {r.seasons?.length > 0 && <span>{r.seasons.length} season price{r.seasons.length === 1 ? '' : 's'}</span>}
            </p>
            <p className="mt-1 text-[13px] text-slate-700">
              Room only <b>{inr(r.basePrice)}</b>
              {r.cpPrice != null && <> · CP {inr(r.cpPrice)}</>}
              {r.mapPrice != null && <> · MAP {inr(r.mapPrice)}</>}
              {r.apPrice != null && <> · AP {inr(r.apPrice)}</>}
              <span className="text-slate-400"> /night</span>
            </p>
          </div>
          <div className="flex gap-2">
            <button className="btn-secondary text-xs" onClick={() => setEditing(r)}><Pencil size={13} /> Edit</button>
            <button className="btn-ghost text-xs text-red-600" onClick={() => remove(r)}><Trash2 size={13} /></button>
          </div>
        </div>
      ))}
      {editing && (
        <RoomTypeModal
          hotelId={hotel._id}
          room={editing === 'new' ? null : editing}
          onClose={() => setEditing(null)}
          onSaved={(h) => { onChange(h); setEditing(null); }}
        />
      )}
    </div>
  );
}

export default function SupplierHotelFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const location = useLocation();
  const [tab, setTab] = useState(location.state?.tab || 'details');
  // After "Save and add rooms" the page moves from /new to the hotel's own address on the Rooms tab.
  useEffect(() => { if (location.state?.tab) setTab(location.state.tab); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const { data: hotel, isLoading } = useQuery({ queryKey: ['supplier-hotel', id], queryFn: () => supplierApi.hotel(id), enabled: !isNew });

  const update = (h) => {
    qc.setQueryData(['supplier-hotel', h._id], h);
    qc.invalidateQueries({ queryKey: ['supplier-hotels'] });
    qc.invalidateQueries({ queryKey: ['supplier-dashboard'] });
  };

  const setStatus = async (status) => {
    try {
      update(await supplierApi.setHotelStatus(hotel._id, status));
      toast.success(status === 'active' ? 'Hotel is live' : status === 'inactive' ? 'Hotel hidden' : 'Saved');
    } catch (err) {
      toast.error(err.message);
    }
  };

  const remove = async () => {
    const ok = await confirm({ title: `Delete ${hotel.name}?`, message: 'The hotel, its rooms and prices will be removed.', confirmLabel: 'Delete' });
    if (!ok) return;
    try {
      await supplierApi.deleteHotel(hotel._id);
      qc.invalidateQueries({ queryKey: ['supplier-hotels'] });
      toast.success('Hotel deleted');
      navigate('/supplier/hotels');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!isNew && isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!isNew && !hotel) return <p className="text-sm text-slate-500">Hotel not found.</p>;

  const tabs = [['details', 'Hotel details', Info], ['rooms', 'Rooms & prices', BedDouble], ['availability', 'Free rooms', CalendarDays]];

  return (
    <div className="space-y-5">
      <div>
        <Link to="/supplier/hotels" className="inline-flex items-center gap-1 text-[13px] text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> My Hotels</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-h1 text-slate-900">{isNew ? 'Add hotel' : hotel.name} {!isNew && <StatusPill status={hotel.status} />}</h1>
          {!isNew && (
            <div className="flex flex-wrap gap-2">
              {hotel.status !== 'active' && <button className="btn-primary" onClick={() => setStatus('active')}><Rocket size={14} /> Make live</button>}
              {hotel.status === 'active' && <button className="btn-secondary" onClick={() => setStatus('inactive')}><EyeOff size={14} /> Hide</button>}
              {hotel.status === 'inactive' && <button className="btn-secondary" onClick={() => setStatus('draft')}><Eye size={14} /> Move to draft</button>}
              <button className="btn-ghost text-red-600" onClick={remove}><Trash2 size={14} /> Delete</button>
            </div>
          )}
        </div>
        {!isNew && hotel.status !== 'active' && (
          <p className="mt-1 text-xs text-slate-500">Travel agents only see hotels that are <b>Live</b>. Add at least one room type, then press Make live.</p>
        )}
      </div>

      {!isNew && (
        <div className="flex gap-6 border-b border-slate-200 px-3">
          {tabs.map(([k, label, Icon]) => (
            <button key={k} onClick={() => setTab(k)} data-active={tab === k} className="tab-line flex items-center gap-1.5">
              <Icon size={14} /> {label}
            </button>
          ))}
        </div>
      )}

      {(isNew || tab === 'details') && (
        <DetailsForm
          key={hotel?.updatedAt || 'new'}
          isNew={isNew}
          initial={isNew ? EMPTY : toForm(hotel)}
          onSaved={(h) => {
            update(h);
            if (isNew) navigate(`/supplier/hotels/${h._id}`, { replace: true, state: { tab: 'rooms' } });
          }}
        />
      )}
      {!isNew && tab === 'rooms' && <RoomsTab hotel={hotel} onChange={update} />}
      {!isNew && tab === 'availability' && <AvailabilityEditor hotel={hotel} />}
    </div>
  );
}
