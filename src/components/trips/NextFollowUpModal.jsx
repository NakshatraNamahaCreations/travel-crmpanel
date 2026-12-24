import { useState, useEffect } from 'react';
import toast from 'react-hot-toast';
import Modal from '../ui/Modal.jsx';
import { localInputToIso } from '../../lib/format.js';

// Follow-ups are mandatory until a lead is closed: closing the last one asks for the next.
// Also used as the field set for "Next follow-up" inside the move-lead pop-ups.

/** "Next follow-up" date + time input, with quick picks. `value` is a datetime-local string. */
export function FollowUpField({ value, onChange, label = 'Next follow-up' }) {
  const pick = (hours) => {
    const d = new Date(Date.now() + hours * 3600000);
    d.setMinutes(0, 0, 0);
    if (hours >= 24) d.setHours(10);
    const pad = (n) => String(n).padStart(2, '0');
    onChange(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`);
  };
  return (
    <div>
      <label className="label">{label} <span className="text-red-500">*</span></label>
      <input type="datetime-local" className="input" value={value} onChange={(e) => onChange(e.target.value)} />
      <div className="mt-1.5 flex flex-wrap gap-1.5">
        {[['In 2 hours', 2], ['Tomorrow 10 am', 24], ['In 3 days', 72], ['Next week', 168]].map(([l, h]) => (
          <button key={l} type="button" onClick={() => pick(h)} className="rounded-full border border-slate-200 px-2.5 py-0.5 text-[11.5px] text-slate-600 hover:border-brand-300 hover:text-brand-700">{l}</button>
        ))}
      </div>
      <p className="mt-1 text-[11px] text-slate-400">The sales person gets a WhatsApp reminder when it is due.</p>
    </div>
  );
}

/** Checks a FollowUpField value; returns the ISO date or null after showing why. */
export function followUpIso(value) {
  const iso = localInputToIso(value);
  if (!iso) { toast.error('Set the next follow-up date and time'); return null; }
  if (new Date(iso).getTime() < Date.now() - 60000) { toast.error('The next follow-up must be now or later'); return null; }
  return iso;
}

export default function NextFollowUpModal({ open, onClose, onSave, pending }) {
  const [when, setWhen] = useState('');
  const [body, setBody] = useState('');
  useEffect(() => { if (open) { setWhen(''); setBody(''); } }, [open]);
  const submit = () => {
    const iso = followUpIso(when);
    if (iso) onSave({ dueDate: iso, body: body.trim() });
  };
  return (
    <Modal open={open} onClose={onClose} title="Set the next follow-up" width="max-w-md">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">This lead is still open, so it needs a next follow-up before this one is closed.</p>
        <FollowUpField value={when} onChange={setWhen} />
        <div>
          <label className="label">What to do <span className="label-optional">optional</span></label>
          <input className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="e.g. Call back for the hotel choice" />
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary">Back</button>
          <button onClick={submit} disabled={pending} className="btn-primary">{pending ? 'Saving…' : 'Close & set next'}</button>
        </div>
      </div>
    </Modal>
  );
}
