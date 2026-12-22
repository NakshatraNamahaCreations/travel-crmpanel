import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { FileText, Loader2, Plus, Trash2, Upload, X } from 'lucide-react';

// Small form pieces shared by the Supplier Marketplace pages (sign-up, hotels, vehicles,
// profile) and the owner's supplier page.

export const inr = (v) => (v == null || v === '' ? '—' : `₹${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`);
export const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');

export function Field({ label, optional, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      {label && (
        <label className="label">
          {label} {optional && <span className="label-optional">(optional)</span>}
        </label>
      )}
      {children}
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : hint ? <p className="mt-1 text-xs text-slate-400">{hint}</p> : null}
    </div>
  );
}

const STATUS_PILL = {
  pending: ['pill-warning', 'Waiting for approval'],
  approved: ['pill-success', 'Approved'],
  rejected: ['pill-error', 'Rejected'],
  blocked: ['pill-neutral', 'Blocked'],
  draft: ['pill-neutral', 'Draft'],
  active: ['pill-success', 'Live'],
  inactive: ['pill-warning', 'Hidden'],
};
export function StatusPill({ status }) {
  const [cls, label] = STATUS_PILL[status] || ['pill-neutral', status];
  return <span className={cls}>{label}</span>;
}

const isPdf = (url = '') => /\.pdf($|\?)/i.test(url);

/** One document: upload an image or PDF, shows a link once uploaded. */
export function FileUploadField({ label, value, onChange, uploader, optional, error, hint, accept = 'image/*,application/pdf' }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) return toast.error('File is too large — please keep it under 8 MB');
    try {
      setBusy(true);
      const { url } = await uploader(file);
      onChange(url);
      toast.success('Uploaded');
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Field label={label} optional={optional} error={error} hint={hint}>
      <div className={`flex items-center gap-2 rounded-lg border border-dashed px-3 py-2 ${error ? 'border-red-300 bg-red-50/40' : 'border-slate-300 bg-slate-50/60'}`}>
        {value ? (
          <a href={value} target="_blank" rel="noreferrer" className="link flex min-w-0 flex-1 items-center gap-1.5 truncate text-[13px]">
            <FileText size={14} className="shrink-0" /> {isPdf(value) ? 'View PDF' : 'View file'}
          </a>
        ) : (
          <span className="flex-1 text-[13px] text-slate-400">No file yet</span>
        )}
        {value && (
          <button type="button" className="rounded p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-700" onClick={() => onChange('')} title="Remove">
            <X size={14} />
          </button>
        )}
        <button type="button" className="btn-secondary shrink-0 py-1.5 text-xs" disabled={busy} onClick={() => ref.current?.click()}>
          {busy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} {value ? 'Change' : 'Upload'}
        </button>
      </div>
      <input ref={ref} type="file" accept={accept} className="hidden" onChange={onFile} />
    </Field>
  );
}

/** A list of photo links: upload from the device or paste a link. */
export function PhotosField({ value = [], onChange, uploader, max = 12 }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [link, setLink] = useState('');
  const add = (url) => onChange([...value, url].slice(0, max));
  const onFiles = async (e) => {
    const files = [...(e.target.files || [])];
    e.target.value = '';
    if (!files.length) return;
    setBusy(true);
    const urls = [];
    for (const f of files.slice(0, max - value.length)) {
      if (!f.type.startsWith('image/')) { toast.error(`${f.name} is not an image`); continue; }
      try { urls.push((await uploader(f)).url); } catch (err) { toast.error(err.message || 'Upload failed'); }
    }
    setBusy(false);
    if (urls.length) onChange([...value, ...urls].slice(0, max));
  };
  return (
    <div>
      {value.length > 0 && (
        <div className="mb-2 flex flex-wrap gap-2">
          {value.map((u, i) => (
            <div key={`${u}-${i}`} className="group relative h-20 w-28 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
              <img src={u} alt="" className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.opacity = '0.2'; }} />
              <button type="button" onClick={() => onChange(value.filter((_, j) => j !== i))}
                className="absolute right-1 top-1 rounded bg-white/90 p-0.5 text-slate-600 shadow hover:text-red-600" title="Remove">
                <X size={13} />
              </button>
            </div>
          ))}
        </div>
      )}
      {value.length < max && (
        <div className="flex flex-wrap gap-1.5">
          <input className="input min-w-[180px] flex-1" placeholder="Paste a photo link (https://…)" value={link} onChange={(e) => setLink(e.target.value)} />
          <button type="button" className="btn-secondary text-xs" disabled={!/^https?:\/\//i.test(link.trim())}
            onClick={() => { add(link.trim()); setLink(''); }}>
            <Plus size={13} /> Add link
          </button>
          <button type="button" className="btn-secondary text-xs" disabled={busy} onClick={() => ref.current?.click()}>
            {busy ? <Loader2 size={13} className="animate-spin" /> : <Upload size={13} />} Upload photos
          </button>
          <input ref={ref} type="file" accept="image/*" multiple className="hidden" onChange={onFiles} />
        </div>
      )}
    </div>
  );
}

/** Free cancellation until N days before, then charge tiers. */
export function CancellationEditor({ value = {}, onChange }) {
  const tiers = value.tiers || [];
  const set = (patch) => onChange({ ...value, ...patch });
  const setTier = (i, patch) => set({ tiers: tiers.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700">
        Free cancellation until
        <input type="number" min="0" className="input w-20" value={value.freeUntilDays ?? ''} onChange={(e) => set({ freeUntilDays: e.target.value })} />
        days before the trip.
      </div>
      {tiers.map((t, i) => (
        <div key={i} className="flex flex-wrap items-center gap-2 text-[13px] text-slate-700">
          If cancelled within
          <input type="number" min="0" className="input w-20" value={t.withinDays ?? ''} onChange={(e) => setTier(i, { withinDays: e.target.value })} />
          days, charge
          <input type="number" min="0" max="100" className="input w-20" value={t.chargePercent ?? ''} onChange={(e) => setTier(i, { chargePercent: e.target.value })} />
          %
          <button type="button" className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600" onClick={() => set({ tiers: tiers.filter((_, j) => j !== i) })} title="Remove">
            <Trash2 size={14} />
          </button>
        </div>
      ))}
      <button type="button" className="btn-ghost text-xs" onClick={() => set({ tiers: [...tiers, { withinDays: '', chargePercent: '' }] })}>
        <Plus size={13} /> Add a charge rule
      </button>
      <textarea className="input min-h-[60px]" placeholder="Any other cancellation notes (optional)" value={value.notes || ''} onChange={(e) => set({ notes: e.target.value })} />
    </div>
  );
}

/** Cleans a cancellation value before sending: drops half-filled tiers. */
export const cleanCancellation = (c = {}) => ({
  freeUntilDays: c.freeUntilDays === '' ? undefined : c.freeUntilDays,
  tiers: (c.tiers || []).filter((t) => t.withinDays !== '' && t.chargePercent !== ''),
  notes: c.notes || '',
});

/** Simple text list editor: "Goa, Panaji, …" as chips. */
export function ChipsInput({ value = [], onChange, placeholder, suggestions = [] }) {
  const [draft, setDraft] = useState('');
  const add = (v) => {
    const t = String(v).trim();
    if (t && !value.some((x) => x.toLowerCase() === t.toLowerCase())) onChange([...value, t]);
    setDraft('');
  };
  return (
    <div>
      <div className="flex flex-wrap gap-1.5">
        {value.map((v) => (
          <span key={v} className="pill-brand">
            {v}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== v))} className="-mr-1 rounded-full p-0.5 hover:bg-brand-100"><X size={11} /></button>
          </span>
        ))}
      </div>
      <input
        className="input mt-1.5"
        placeholder={placeholder}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(draft); }
        }}
        onBlur={() => draft && add(draft)}
      />
      {suggestions.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1">
          {suggestions.filter((s) => !value.includes(s)).map((s) => (
            <button key={s} type="button" className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] text-slate-500 hover:border-brand-300 hover:text-brand-700" onClick={() => add(s)}>
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
