import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { supplierApi } from '../../api/supplier.js';
import { Field, inr } from './SupplierFields.jsx';

// Month calendar of free rooms for one room type, with a date-range editor: set the number of
// free rooms, close dates (stop-sell), open them again, or reset to the full room count.

const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`;
const todayYmd = () => { const t = new Date(); return ymd(t.getFullYear(), t.getMonth(), t.getDate()); };
const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AvailabilityEditor({ hotel }) {
  const rooms = hotel.rooms || [];
  const qc = useQueryClient();
  const [roomId, setRoomId] = useState(rooms[0]?._id || '');
  const [month, setMonth] = useState(() => { const t = new Date(); return { y: t.getFullYear(), m: t.getMonth() }; });
  const [range, setRange] = useState({ from: '', to: '' });
  const [action, setAction] = useState('set');
  const [freeRooms, setFreeRooms] = useState('');
  const [busy, setBusy] = useState(false);

  const room = rooms.find((r) => r._id === roomId);
  const daysInMonth = new Date(month.y, month.m + 1, 0).getDate();
  const from = ymd(month.y, month.m, 1);
  const to = ymd(month.y, month.m, daysInMonth);
  const key = ['supplier-avail', hotel._id, roomId, from];

  const { data, isFetching } = useQuery({
    queryKey: key,
    queryFn: () => supplierApi.availability(hotel._id, roomId, from, to),
    enabled: !!roomId,
  });
  const byDate = useMemo(() => new Map((data?.days || []).map((d) => [d.date, d])), [data]);

  if (!rooms.length) {
    return <div className="card py-10 text-center text-[13px] text-slate-500">Add a room type first, then set its free rooms here.</div>;
  }

  const lead = (new Date(month.y, month.m, 1).getDay() + 6) % 7; // Monday first
  const today = todayYmd();
  const shift = (n) => setMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });

  // Click once for the start date, again for the end date.
  const pick = (date) => {
    if (!range.from || range.to) return setRange({ from: date, to: '' });
    if (date < range.from) return setRange({ from: date, to: range.from });
    return setRange({ from: range.from, to: date });
  };
  const inRange = (date) => range.from && date >= range.from && date <= (range.to || range.from);

  const apply = async () => {
    const r = { from: range.from, to: range.to || range.from };
    if (!r.from) return toast.error('Pick the dates first');
    if (action === 'set' && freeRooms === '') return toast.error('Enter how many rooms are free');
    try {
      setBusy(true);
      await supplierApi.setAvailability(hotel._id, roomId, { ...r, action, freeRooms: action === 'set' ? freeRooms : undefined });
      toast.success('Availability saved');
      qc.invalidateQueries({ queryKey: ['supplier-avail', hotel._id, roomId] });
      setRange({ from: '', to: '' });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const monthLabel = new Date(month.y, month.m, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
      <div className="card">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <select className="input w-auto" value={roomId} onChange={(e) => { setRoomId(e.target.value); setRange({ from: '', to: '' }); }}>
            {rooms.map((r) => <option key={r._id} value={r._id}>{r.name} ({r.totalRooms} rooms)</option>)}
          </select>
          <div className="flex items-center gap-1">
            <button className="btn-ghost p-1.5" onClick={() => shift(-1)} aria-label="Previous month"><ChevronLeft size={16} /></button>
            <span className="w-36 text-center text-[14px] font-semibold text-slate-800">{monthLabel}</span>
            <button className="btn-ghost p-1.5" onClick={() => shift(1)} aria-label="Next month"><ChevronRight size={16} /></button>
            {isFetching && <Loader2 size={14} className="ml-1 animate-spin text-slate-400" />}
          </div>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-[11px] font-semibold text-slate-400">
          {WEEK.map((w) => <div key={w}>{w}</div>)}
        </div>
        <div className="mt-1 grid grid-cols-7 gap-1">
          {Array.from({ length: lead }).map((_, i) => <div key={`b${i}`} />)}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const date = ymd(month.y, month.m, i + 1);
            const d = byDate.get(date);
            const past = date < today;
            const closed = d?.closed;
            const free = d ? d.freeRooms : room?.totalRooms;
            const tone = closed ? 'bg-red-50 text-red-700 border-red-200'
              : free === 0 ? 'bg-amber-50 text-amber-700 border-amber-200'
              : d?.changed ? 'bg-sky-50 text-sky-800 border-sky-200'
              : 'bg-white text-slate-700 border-slate-200';
            return (
              <button key={date} type="button" disabled={past} onClick={() => pick(date)}
                className={`flex min-h-[58px] flex-col items-start rounded-lg border p-1.5 text-left transition disabled:opacity-40 ${tone} ${inRange(date) ? 'ring-2 ring-brand-500' : 'hover:border-slate-400'}`}>
                <span className="text-[12px] font-semibold">{i + 1}</span>
                <span className="mt-auto text-[10.5px] leading-tight">{closed ? 'Closed' : `${free ?? '–'} free`}</span>
                {d?.price != null && !closed && <span className="hidden text-[10px] text-slate-400 sm:block">{inr(d.price)}</span>}
              </button>
            );
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-3 text-[11px] text-slate-500">
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-slate-200 bg-white" /> All rooms free</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-sky-200 bg-sky-50" /> Changed by you</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-amber-200 bg-amber-50" /> Sold out</span>
          <span className="flex items-center gap-1"><span className="h-3 w-3 rounded border border-red-200 bg-red-50" /> Closed (stop-sell)</span>
        </div>
      </div>

      <div className="card h-fit space-y-4">
        <div>
          <p className="text-[14px] font-semibold text-slate-900">Change dates</p>
          <p className="text-xs text-slate-500">Tap a start date and an end date on the calendar, or type them here.</p>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Field label="From"><input type="date" className="input" min={today} value={range.from} onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} /></Field>
          <Field label="To"><input type="date" className="input" min={range.from || today} value={range.to} onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} /></Field>
        </div>
        <div className="space-y-1.5 text-[13px] text-slate-700">
          {[['set', 'Set free rooms'], ['close', 'Close these dates (stop-sell)'], ['open', 'Open these dates again'], ['reset', 'Reset to all rooms free']].map(([v, label]) => (
            <label key={v} className="flex items-center gap-2"><input type="radio" name="av-action" checked={action === v} onChange={() => setAction(v)} /> {label}</label>
          ))}
        </div>
        {action === 'set' && (
          <Field label="Free rooms on each of these dates" hint={`Up to ${room?.totalRooms ?? 0}`}>
            <input type="number" min="0" max={room?.totalRooms} className="input" value={freeRooms} onChange={(e) => setFreeRooms(e.target.value)} />
          </Field>
        )}
        <button className="btn-primary w-full" onClick={apply} disabled={busy}>
          {busy && <Loader2 size={14} className="animate-spin" />} Save
        </button>
      </div>
    </div>
  );
}
