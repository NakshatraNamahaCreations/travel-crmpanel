import { useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal.jsx';
import { supplierApi } from '../../api/supplier.js';
import { Field, PhotosField } from './SupplierFields.jsx';

// Add or edit one room type: occupancy, rooms, prices per meal plan, extra charges, seasons.

const blankRoom = {
  name: '', photos: [], maxAdults: 2, maxChildren: 1, totalRooms: 1,
  basePrice: '', cpPrice: '', mapPrice: '', apPrice: '',
  extraAdult: '', childWithBed: '', childWithoutBed: '',
  seasons: [], status: 'active',
};
const blankSeason = { name: '', from: '', to: '', price: '', cpPrice: '', mapPrice: '', apPrice: '' };
const val = (v) => (v == null ? '' : v);

const SUGGEST = ['Standard', 'Deluxe', 'Super Deluxe', 'Suite', 'Family Room', 'Cottage'];

export default function RoomTypeModal({ hotelId, room, onClose, onSaved }) {
  const [f, setF] = useState(() => {
    if (!room) return blankRoom;
    const r = { ...blankRoom, ...room };
    for (const k of ['basePrice', 'cpPrice', 'mapPrice', 'apPrice', 'extraAdult', 'childWithBed', 'childWithoutBed']) r[k] = val(r[k]);
    r.seasons = (room.seasons || []).map((s) => ({ ...blankSeason, ...s, cpPrice: val(s.cpPrice), mapPrice: val(s.mapPrice), apPrice: val(s.apPrice) }));
    return r;
  });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setSeason = (i, k, v) => setF((p) => ({ ...p, seasons: p.seasons.map((s, j) => (j === i ? { ...s, [k]: v } : s)) }));

  const save = async () => {
    if (!f.name.trim()) return toast.error('Enter the room name');
    if (f.basePrice === '') return toast.error('Enter the room only price per night');
    for (const s of f.seasons) {
      if (!s.from || !s.to || s.price === '') return toast.error('Each season needs a start date, end date and price');
      if (s.from > s.to) return toast.error('A season ends before it starts');
    }
    const { _id, createdAt, updatedAt, ...payload } = f;
    payload.seasons = f.seasons.map(({ createdAt: a, updatedAt: b, ...s }) => s);
    try {
      setBusy(true);
      const hotel = room
        ? await supplierApi.updateRoom(hotelId, room._id, payload)
        : await supplierApi.addRoom(hotelId, payload);
      toast.success(room ? 'Room type saved' : 'Room type added');
      onSaved(hotel);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const money = (k, label, opts = {}) => (
    <Field label={label} optional={opts.optional} hint={opts.hint}>
      <div className="relative">
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">₹</span>
        <input type="number" min="0" className="input pl-7" value={f[k]} onChange={set(k)} />
      </div>
    </Field>
  );

  return (
    <Modal open onClose={onClose} title={room ? `Edit ${room.name}` : 'Add room type'} width="max-w-3xl">
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Room name" hint={!room ? `e.g. ${SUGGEST.slice(0, 4).join(', ')}` : undefined}>
            <input className="input" value={f.name} onChange={set('name')} list="room-suggest" />
            <datalist id="room-suggest">{SUGGEST.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <Field label="Status">
            <select className="input" value={f.status} onChange={set('status')}>
              <option value="active">Available for booking</option>
              <option value="inactive">Hidden</option>
            </select>
          </Field>
          <Field label="Max adults"><input type="number" min="1" className="input" value={f.maxAdults} onChange={set('maxAdults')} /></Field>
          <Field label="Max children"><input type="number" min="0" className="input" value={f.maxChildren} onChange={set('maxChildren')} /></Field>
          <Field label="Total rooms of this type" hint="Free rooms on each date start from this number"><input type="number" min="0" className="input" value={f.totalRooms} onChange={set('totalRooms')} /></Field>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-slate-800">Price per room per night</p>
          <div className="grid gap-3 sm:grid-cols-4">
            {money('basePrice', 'Room only (EP)')}
            {money('cpPrice', 'With breakfast (CP)', { optional: true })}
            {money('mapPrice', 'Breakfast + dinner (MAP)', { optional: true })}
            {money('apPrice', 'All meals (AP)', { optional: true })}
          </div>
          <p className="mt-1 text-xs text-slate-400">Leave a meal plan empty if you do not offer it.</p>
        </div>

        <div>
          <p className="mb-2 text-[13px] font-semibold text-slate-800">Extra charges per night</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {money('extraAdult', 'Extra adult', { optional: true })}
            {money('childWithBed', 'Child with bed', { optional: true })}
            {money('childWithoutBed', 'Child without bed', { optional: true })}
          </div>
        </div>

        <div>
          <p className="mb-1 text-[13px] font-semibold text-slate-800">Season prices</p>
          <p className="mb-2 text-xs text-slate-500">For peak or off seasons. On these dates the season price is used instead of the normal price.</p>
          <div className="space-y-3">
            {f.seasons.map((s, i) => (
              <div key={i} className="rounded-xl border border-slate-200 bg-slate-50/60 p-3">
                <div className="grid gap-2 sm:grid-cols-[1fr_150px_150px_auto]">
                  <input className="input" placeholder="Season name (e.g. Christmas)" value={s.name} onChange={(e) => setSeason(i, 'name', e.target.value)} />
                  <input type="date" className="input" value={s.from} onChange={(e) => setSeason(i, 'from', e.target.value)} />
                  <input type="date" className="input" value={s.to} onChange={(e) => setSeason(i, 'to', e.target.value)} />
                  <button type="button" className="btn-ghost text-red-600" onClick={() => setF((p) => ({ ...p, seasons: p.seasons.filter((_, j) => j !== i) }))}><Trash2 size={14} /></button>
                </div>
                <div className="mt-2 grid gap-2 sm:grid-cols-4">
                  {[['price', 'Room only ₹'], ['cpPrice', 'With breakfast ₹'], ['mapPrice', 'Breakfast + dinner ₹'], ['apPrice', 'All meals ₹']].map(([k, ph]) => (
                    <input key={k} type="number" min="0" className="input" placeholder={ph} value={s[k]} onChange={(e) => setSeason(i, k, e.target.value)} />
                  ))}
                </div>
              </div>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-2 text-xs" onClick={() => setF((p) => ({ ...p, seasons: [...p.seasons, blankSeason] }))}>
            <Plus size={13} /> Add season price
          </button>
        </div>

        <Field label="Room photos" optional>
          <PhotosField value={f.photos} onChange={(photos) => setF((p) => ({ ...p, photos }))} uploader={supplierApi.upload} />
        </Field>

        <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn-primary" onClick={save} disabled={busy}>
            {busy && <Loader2 size={14} className="animate-spin" />} {room ? 'Save room type' : 'Add room type'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
