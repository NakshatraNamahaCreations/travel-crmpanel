import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Eye, EyeOff, Loader2, Plus, Rocket, Trash2 } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import {
  Field, PhotosField, FileUploadField, CancellationEditor, cleanCancellation, ChipsInput, StatusPill,
} from '../../components/supplier/SupplierFields.jsx';
import { VEHICLE_TYPE_LABEL } from './SupplierVehiclesPage.jsx';

// Add / edit one vehicle: details, prices (per day, per km, routes), cities covered, dates not
// free, cancellation rules and terms.

const EMPTY = {
  vehicleType: 'car', model: '', registrationNumber: '', photos: [], seats: 4, ac: true,
  driverName: '', driverPhone: '', rcDocument: '',
  pricing: { perDay: '', perKm: '', minKmPerDay: 250 },
  routes: [], baseCity: '', citiesCovered: [], unavailable: [],
  cancellation: { freeUntilDays: 3, tiers: [{ withinDays: 3, chargePercent: 50 }, { withinDays: 1, chargePercent: 100 }], notes: '' },
  terms: '',
};
const val = (v) => (v == null ? '' : v);
const toForm = (v) => ({
  ...EMPTY,
  ...v,
  driverName: v.driverName || '', driverPhone: v.driverPhone || '', rcDocument: v.rcDocument || '', baseCity: v.baseCity || '', terms: v.terms || '',
  pricing: { perDay: val(v.pricing?.perDay), perKm: val(v.pricing?.perKm), minKmPerDay: val(v.pricing?.minKmPerDay) },
  routes: (v.routes || []).map((r) => ({ from: r.from, to: r.to, price: val(r.price), notes: r.notes || '' })),
  unavailable: (v.unavailable || []).map((u) => ({ from: u.from, to: u.to, reason: u.reason || '' })),
  cancellation: { freeUntilDays: val(v.cancellation?.freeUntilDays), tiers: v.cancellation?.tiers || [], notes: v.cancellation?.notes || '' },
});

function VehicleForm({ initial, isNew, onSaved }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setPrice = (k) => (e) => setF((p) => ({ ...p, pricing: { ...p.pricing, [k]: e.target.value } }));
  const setRow = (list, i, k, v) => setF((p) => ({ ...p, [list]: p[list].map((r, j) => (j === i ? { ...r, [k]: v } : r)) }));
  const addRow = (list, row) => setF((p) => ({ ...p, [list]: [...p[list], row] }));
  const delRow = (list, i) => setF((p) => ({ ...p, [list]: p[list].filter((_, j) => j !== i) }));

  const save = async (e) => {
    e.preventDefault();
    if (!f.model.trim()) return toast.error('Enter the vehicle model');
    if (!f.registrationNumber.trim()) return toast.error('Enter the registration number');
    for (const r of f.routes) if (!r.from.trim() || !r.to.trim() || r.price === '') return toast.error('Each route needs From, To and a price');
    for (const u of f.unavailable) {
      if (!u.from || !u.to) return toast.error('Each "not free" entry needs a start and end date');
      if (u.from > u.to) return toast.error('A "not free" entry ends before it starts');
    }
    const payload = {
      vehicleType: f.vehicleType, model: f.model, registrationNumber: f.registrationNumber, photos: f.photos,
      seats: f.seats, ac: !!f.ac, driverName: f.driverName, driverPhone: f.driverPhone, rcDocument: f.rcDocument,
      pricing: f.pricing, routes: f.routes, baseCity: f.baseCity, citiesCovered: f.citiesCovered,
      unavailable: f.unavailable, cancellation: cleanCancellation(f.cancellation), terms: f.terms,
    };
    try {
      setBusy(true);
      const saved = isNew ? await supplierApi.createVehicle(payload) : await supplierApi.updateVehicle(initial._id, payload);
      toast.success(isNew ? 'Vehicle added' : 'Vehicle saved');
      onSaved(saved);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const rupee = (value, onChange, placeholder) => (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-slate-400">₹</span>
      <input type="number" min="0" className="input pl-7" value={value} onChange={onChange} placeholder={placeholder} />
    </div>
  );

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="card space-y-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Vehicle details</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Field label="Vehicle type">
            <select className="input" value={f.vehicleType} onChange={set('vehicleType')}>
              {Object.entries(VEHICLE_TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <Field label="Model"><input className="input" value={f.model} onChange={set('model')} placeholder="e.g. Toyota Innova Crysta" /></Field>
          <Field label="Registration number"><input className="input uppercase" value={f.registrationNumber} onChange={set('registrationNumber')} placeholder="KA01AB1234" /></Field>
          <Field label="Seats (excluding driver)"><input type="number" min="1" className="input" value={f.seats} onChange={set('seats')} /></Field>
          <Field label="AC">
            <select className="input" value={f.ac ? 'yes' : 'no'} onChange={(e) => setF((p) => ({ ...p, ac: e.target.value === 'yes' }))}>
              <option value="yes">AC</option>
              <option value="no">Non-AC</option>
            </select>
          </Field>
          <Field label="Driver name" optional><input className="input" value={f.driverName} onChange={set('driverName')} /></Field>
          <Field label="Driver phone" optional><input className="input" inputMode="tel" value={f.driverPhone} onChange={set('driverPhone')} /></Field>
          <Field label="Base city" optional><input className="input" value={f.baseCity} onChange={set('baseCity')} placeholder="Where the vehicle is parked" /></Field>
        </div>
        <FileUploadField label="Vehicle RC" optional value={f.rcDocument} onChange={(rcDocument) => setF((p) => ({ ...p, rcDocument }))} uploader={supplierApi.upload} />
        <Field label="Vehicle photos" optional>
          <PhotosField value={f.photos} onChange={(photos) => setF((p) => ({ ...p, photos }))} uploader={supplierApi.upload} />
        </Field>
      </div>

      <div className="card space-y-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Prices</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="Per day price" optional>{rupee(f.pricing.perDay, setPrice('perDay'))}</Field>
          <Field label="Per km price" optional>{rupee(f.pricing.perKm, setPrice('perKm'))}</Field>
          <Field label="Minimum km per day" optional><input type="number" min="0" className="input" value={f.pricing.minKmPerDay} onChange={setPrice('minKmPerDay')} /></Field>
        </div>
        <div>
          <p className="mb-1 text-[13px] font-semibold text-slate-800">Route prices <span className="label-optional">(optional)</span></p>
          <p className="mb-2 text-xs text-slate-500">Fixed prices for common trips, e.g. Airport → City, Bangalore → Mysore.</p>
          <div className="space-y-2">
            {f.routes.map((r, i) => (
              <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_130px_1fr_auto]">
                <input className="input" placeholder="From" value={r.from} onChange={(e) => setRow('routes', i, 'from', e.target.value)} />
                <input className="input" placeholder="To" value={r.to} onChange={(e) => setRow('routes', i, 'to', e.target.value)} />
                {rupee(r.price, (e) => setRow('routes', i, 'price', e.target.value), 'Price')}
                <input className="input" placeholder="Notes (one way / round trip)" value={r.notes} onChange={(e) => setRow('routes', i, 'notes', e.target.value)} />
                <button type="button" className="btn-ghost text-red-600" onClick={() => delRow('routes', i)}><Trash2 size={14} /></button>
              </div>
            ))}
          </div>
          <button type="button" className="btn-ghost mt-2 text-xs" onClick={() => addRow('routes', { from: '', to: '', price: '', notes: 'One way' })}><Plus size={13} /> Add route price</button>
        </div>
        <Field label="Cities covered" optional>
          <ChipsInput value={f.citiesCovered} onChange={(citiesCovered) => setF((p) => ({ ...p, citiesCovered }))} placeholder="Type a city and press Enter" />
        </Field>
      </div>

      <div className="card space-y-3">
        <h2 className="text-[15px] font-semibold text-slate-900">Dates not free</h2>
        <p className="-mt-2 text-xs text-slate-500">Add dates when this vehicle cannot be booked (servicing, already booked elsewhere…).</p>
        {f.unavailable.map((u, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[160px_160px_1fr_auto]">
            <input type="date" className="input" value={u.from} onChange={(e) => setRow('unavailable', i, 'from', e.target.value)} />
            <input type="date" className="input" value={u.to} min={u.from} onChange={(e) => setRow('unavailable', i, 'to', e.target.value)} />
            <input className="input" placeholder="Reason (optional)" value={u.reason} onChange={(e) => setRow('unavailable', i, 'reason', e.target.value)} />
            <button type="button" className="btn-ghost text-red-600" onClick={() => delRow('unavailable', i)}><Trash2 size={14} /></button>
          </div>
        ))}
        <button type="button" className="btn-ghost text-xs" onClick={() => addRow('unavailable', { from: '', to: '', reason: '' })}><Plus size={13} /> Add dates</button>
      </div>

      <div className="card space-y-4">
        <h2 className="text-[15px] font-semibold text-slate-900">Cancellation rules</h2>
        <CancellationEditor value={f.cancellation} onChange={(cancellation) => setF((p) => ({ ...p, cancellation }))} />
      </div>

      <div className="card space-y-2">
        <h2 className="text-[15px] font-semibold text-slate-900">Terms & conditions</h2>
        <textarea className="input min-h-[110px]" value={f.terms} onChange={set('terms')} placeholder="e.g. Toll, parking and driver night charges extra. Driver allowance ₹300 per night…" />
      </div>

      <div className="flex justify-end">
        <button type="submit" className="btn-primary px-6" disabled={busy}>
          {busy && <Loader2 size={14} className="animate-spin" />} {isNew ? 'Add vehicle' : 'Save vehicle'}
        </button>
      </div>
    </form>
  );
}

export default function SupplierVehicleFormPage() {
  const { id } = useParams();
  const isNew = !id;
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { data: vehicle, isLoading } = useQuery({ queryKey: ['supplier-vehicle', id], queryFn: () => supplierApi.vehicle(id), enabled: !isNew });

  const update = (v) => {
    qc.setQueryData(['supplier-vehicle', v._id], v);
    qc.invalidateQueries({ queryKey: ['supplier-vehicles'] });
    qc.invalidateQueries({ queryKey: ['supplier-dashboard'] });
  };
  const setStatus = async (status) => {
    try {
      update(await supplierApi.setVehicleStatus(vehicle._id, status));
      toast.success(status === 'active' ? 'Vehicle is live' : status === 'inactive' ? 'Vehicle hidden' : 'Saved');
    } catch (err) {
      toast.error(err.message);
    }
  };
  const remove = async () => {
    if (!(await confirm({ title: `Delete ${vehicle.model} (${vehicle.registrationNumber})?`, message: 'This vehicle and its prices will be removed.', confirmLabel: 'Delete' }))) return;
    try {
      await supplierApi.deleteVehicle(vehicle._id);
      qc.invalidateQueries({ queryKey: ['supplier-vehicles'] });
      toast.success('Vehicle deleted');
      navigate('/supplier/vehicles');
    } catch (err) {
      toast.error(err.message);
    }
  };

  if (!isNew && isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!isNew && !vehicle) return <p className="text-sm text-slate-500">Vehicle not found.</p>;

  return (
    <div className="space-y-5">
      <div>
        <Link to="/supplier/vehicles" className="inline-flex items-center gap-1 text-[13px] text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> My Vehicles</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <h1 className="flex items-center gap-2 text-h1 text-slate-900">
            {isNew ? 'Add vehicle' : `${vehicle.model} · ${vehicle.registrationNumber}`} {!isNew && <StatusPill status={vehicle.status} />}
          </h1>
          {!isNew && (
            <div className="flex flex-wrap gap-2">
              {vehicle.status !== 'active' && <button className="btn-primary" onClick={() => setStatus('active')}><Rocket size={14} /> Make live</button>}
              {vehicle.status === 'active' && <button className="btn-secondary" onClick={() => setStatus('inactive')}><EyeOff size={14} /> Hide</button>}
              {vehicle.status === 'inactive' && <button className="btn-secondary" onClick={() => setStatus('draft')}><Eye size={14} /> Move to draft</button>}
              <button className="btn-ghost text-red-600" onClick={remove}><Trash2 size={14} /> Delete</button>
            </div>
          )}
        </div>
        {!isNew && vehicle.status !== 'active' && (
          <p className="mt-1 text-xs text-slate-500">Travel agents only see vehicles that are <b>Live</b>. Add a price, then press Make live.</p>
        )}
      </div>
      <VehicleForm
        key={vehicle?.updatedAt || 'new'}
        isNew={isNew}
        initial={isNew ? EMPTY : toForm(vehicle)}
        onSaved={(v) => {
          update(v);
          if (isNew) navigate(`/supplier/vehicles/${v._id}`, { replace: true });
        }}
      />
    </div>
  );
}
