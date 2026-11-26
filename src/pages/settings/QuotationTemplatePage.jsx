import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  AlertTriangle, ArrowDown, ArrowUp, Image as ImageIcon, Loader2, Plus, RotateCcw, Trash2,
} from 'lucide-react';
import { orgProfileApi } from '../../api/orgProfile.js';
import { destinationsApi } from '../../api/masterData.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { cn } from '../../lib/cn.js';

/* Quotation Template — what the quotation PDF looks like for this company.
   The document used to take its cover art, colours and terms from a static config file, so
   every tenant's quotation came out branded as the first one's. Everything here is optional:
   whatever is left alone keeps rendering exactly as it did before. */

// Downscale before upload. A cover banner is full-width artwork, so it keeps more width than a
// logo — but an untouched 12-megapixel phone photo would otherwise travel to the server, to
// Cloudinary and into every PDF render.
const fileToDataUrl = (file, maxW = 1800) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, maxW / img.width);
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL(file.type === 'image/png' ? 'image/png' : 'image/jpeg', 0.85));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });

const uid = () => 'tmp-' + Math.random().toString(36).slice(2, 10);

/**
 * Brings a row you have just added into view and puts the cursor in it.
 *
 * Without this, adding a row at the foot of the page appeared to do nothing: the new row lands
 * below the fold, and the save bar — which is fixed to the bottom of the window and appears at
 * that very moment, because adding the row is what makes the page dirty — covers the spot it
 * landed in. Page padding alone cannot help, since nothing scrolls.
 *
 * Returns [key, markAdded, ref]: pass the ref to the row whose key matches, and it reveals
 * itself once as it mounts.
 */
function useRevealOnAdd() {
  const [key, setKey] = useState(null);
  const ref = useCallback((el) => {
    if (!el || !key) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // preventScroll: the browser's own focus scroll would fight the smooth one above.
    el.querySelector('input, textarea')?.focus({ preventScroll: true });
    setKey(null);
  }, [key]);
  const markAdded = (k) => { setKey(k); return k; };
  return [key, markAdded, ref];
}

function ImagePicker({ value, onChange, label, aspect = 'h-28' }) {
  const ref = useRef(null);
  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\//.test(file.type)) return toast.error('Please choose an image file');
    try { onChange(await fileToDataUrl(file)); } catch { toast.error('Could not read that image'); }
  };
  return (
    <div>
      {value ? (
        <div className={cn('overflow-hidden rounded-lg border border-slate-200 bg-slate-50', aspect)}>
          <img src={value} alt={label} className="h-full w-full object-cover" />
        </div>
      ) : (
        <div className={cn('grid place-items-center rounded-lg border border-dashed border-slate-300 bg-slate-50 text-slate-400', aspect)}>
          <span className="flex flex-col items-center gap-1 text-[12px]"><ImageIcon size={18} /> No image yet</span>
        </div>
      )}
      <div className="mt-2 flex gap-2">
        <button type="button" className="btn-secondary text-[12.5px]" onClick={() => ref.current?.click()}>
          {value ? 'Replace' : 'Upload'}
        </button>
        {value && (
          <button type="button" className="btn-ghost text-[12.5px] text-slate-500 hover:text-red-600" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      <input ref={ref} type="file" accept="image/*" className="hidden" onChange={pick} />
    </div>
  );
}

/** A short editable list — phone numbers, email addresses. Always keeps one empty row so
 *  adding the next value needs no button press; blank rows are dropped on save. */
function ListField({ label, hint, values, placeholder, type = 'text', disabled, onChange }) {
  const rows = values.length ? values : [''];
  const setAt = (i, v) => {
    const next = rows.map((x, k) => (k === i ? v : x));
    // Grow by one as soon as the last row is used, so a second number is one click away.
    if (i === rows.length - 1 && v.trim() && rows.length < 6) next.push('');
    onChange(next);
  };
  return (
    <div>
      <span className="label">{label}</span>
      <div className="space-y-1.5">
        {rows.map((v, i) => (
          <div key={i} className="flex items-center gap-2">
            <input
              className="input min-w-0 flex-1"
              type={type}
              value={v}
              placeholder={placeholder}
              disabled={disabled}
              onChange={(e) => setAt(i, e.target.value)}
            />
            {!disabled && rows.length > 1 && (
              <button
                type="button"
                className="shrink-0 rounded p-1 text-slate-400 hover:text-red-600"
                aria-label={`Remove ${label.toLowerCase()}`}
                onClick={() => onChange(rows.filter((_, k) => k !== i))}
              ><Trash2 size={14} /></button>
            )}
          </div>
        ))}
      </div>
      {hint && <span className="mt-1 block text-[11.5px] text-slate-500">{hint}</span>}
    </div>
  );
}

function ColorField({ role, value, fallback, onChange }) {
  const shown = value || fallback;
  return (
    <div className="flex items-center gap-3 py-2.5">
      <input
        type="color"
        value={shown}
        onChange={(e) => onChange(e.target.value)}
        className="h-9 w-12 shrink-0 cursor-pointer rounded border border-slate-200 bg-white p-0.5"
        aria-label={role.label}
      />
      <div className="min-w-0 flex-1">
        <b className="block text-[13px] font-semibold text-slate-900">{role.label}</b>
        <p className="text-[12px] text-slate-500">{role.hint}</p>
      </div>
      <input
        className="input w-[110px] shrink-0 font-mono text-[12px]"
        value={shown}
        onChange={(e) => onChange(e.target.value)}
        spellCheck={false}
      />
      {value && value.toLowerCase() !== fallback.toLowerCase() && (
        <button
          type="button"
          className="shrink-0 rounded p-1 text-slate-400 hover:text-slate-700"
          title="Back to the default"
          onClick={() => onChange(null)}
        ><RotateCcw size={14} /></button>
      )}
    </div>
  );
}

export default function QuotationTemplatePage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can, hasRole } = useAuth();
  const canEdit = hasRole('owner') || can('settings.edit');

  const profileQuery = useQuery({ queryKey: ['org-profile'], queryFn: orgProfileApi.get });
  const defaultsQuery = useQuery({ queryKey: ['org-profile', 'quotation-defaults'], queryFn: orgProfileApi.quotationDefaults });
  const destQuery = useQuery({ queryKey: ['destinations', 'all'], queryFn: () => destinationsApi.search('', 200) });

  const [draft, setDraft] = useState(null);
  const [baseline, setBaseline] = useState(null);

  // Seed the editor once the profile arrives, and again whenever a save returns, so the page
  // reflects what the server actually stored rather than what was typed.
  useEffect(() => {
    if (!profileQuery.data) return;
    const p = profileQuery.data;
    const q = p.quotation || {};
    const addr = (p.contactAddresses || []).find((a) => a.primary) || (p.contactAddresses || [])[0] || {};
    const seeded = {
      // The letterhead and footer of every page come from these, so they are editable here
      // rather than only on the Organization Profile page — an agent fixing the phone number
      // printed on a quotation should not have to know which of two screens owns it.
      logo: p.images?.logo || null,
      brandName: p.brandName || p.officialName || '',
      website: p.website || '',
      phones: (p.supportPhones || []).length ? [...p.supportPhones] : [''],
      emails: (p.emails || []).length ? [...p.emails] : [''],
      address: addr.address || '',
      addressId: addr._id || null,
      template: q.template || 'classic',
      tagline: q.tagline || '',
      watermark: q.watermark || '',
      watermarkOff: !!q.watermarkOff,
      whyUs: (q.whyUs || []).map((w) => ({ ...w, _key: w._id || uid() })),
      colors: { ...(q.colors || {}) },
      banners: (q.banners || []).map((b) => ({ ...b, _key: b._id || uid() })),
      defaultBanner: q.defaultBanner || null,
      terms: (q.terms || []).map((s) => ({ ...s, _key: s._id || uid(), items: s.items || [] })),
      bookingTerms: q.bookingTerms || '',
      termsCustomised: Array.isArray(q.terms),
    };
    setDraft(seeded);
    setBaseline(JSON.stringify(seeded));
  }, [profileQuery.data]);

  const saveMut = useMutation({
    mutationFn: (payload) => orgProfileApi.update(payload),
    onSuccess: (doc) => {
      toast.success('Quotation template saved');
      qc.setQueryData(['org-profile'], doc);
    },
    onError: (e) => toast.error(e.response?.data?.message || e.message || 'Could not save'),
  });

  const defaults = defaultsQuery.data;
  const dirty = useMemo(() => draft && baseline && JSON.stringify(draft) !== baseline, [draft, baseline]);
  // One per list, so adding a banner does not scroll to a terms section.
  const [newBanner, addBanner, bannerRef] = useRevealOnAdd();
  const [newTerm, addTerm, termRef] = useRevealOnAdd();
  const [newWhy, addWhy, whyRef] = useRevealOnAdd();

  if (profileQuery.isLoading || !draft) {
    return (
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Loading the template…
        </div>
      </div>
    );
  }

  if (profileQuery.error) {
    return (
      <div className="px-4 py-4 sm:px-6 sm:py-5">
        <div className="card flex items-start gap-2 border-red-200 bg-red-50 text-[13px] text-red-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>{profileQuery.error.response?.data?.message || profileQuery.error.message}</span>
        </div>
      </div>
    );
  }

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));
  const setBanner = (key, patch) =>
    set({ banners: draft.banners.map((b) => (b._key === key ? { ...b, ...patch } : b)) });
  const setTerm = (key, patch) =>
    set({ terms: draft.terms.map((s) => (s._key === key ? { ...s, ...patch } : s)) });

  const move = (list, idx, dir, field) => {
    const next = [...list];
    const to = idx + dir;
    if (to < 0 || to >= next.length) return;
    [next[idx], next[to]] = [next[to], next[idx]];
    set({ [field]: next.map((x, i) => ({ ...x, order: i })) });
  };

  const save = () => {
    for (const b of draft.banners) {
      if (!String(b.label || '').trim()) return toast.error('Every banner needs a name');
      if (!b.image) return toast.error(`"${b.label}" has no image yet`);
    }
    for (const s of draft.terms) {
      if (!String(s.heading || '').trim()) return toast.error('Every terms section needs a heading');
    }
    const phones = draft.phones.map((x) => x.trim()).filter(Boolean);
    const emails = draft.emails.map((x) => x.trim()).filter(Boolean);
    // Keep the rest of the primary address intact (label, gstin): this page edits the street
    // address only, and the Organization Profile page owns the other fields.
    const existing = profileQuery.data?.contactAddresses || [];
    const idx = Math.max(0, existing.findIndex((a) => (draft.addressId ? String(a._id) === String(draft.addressId) : a.primary)));
    const contactAddresses = existing.length
      ? existing.map((a, i) => (i === idx ? { ...a, address: draft.address, phone: phones[0] || a.phone, email: emails[0] || a.email } : a))
      : [{ label: 'Address', address: draft.address, phone: phones[0] || '', email: emails[0] || '', primary: true }];

    saveMut.mutate({
      images: { ...(profileQuery.data?.images || {}), logo: draft.logo },
      brandName: draft.brandName,
      website: draft.website,
      supportPhones: phones,
      emails,
      contactAddresses,
      quotation: {
        template: draft.template,
        tagline: draft.tagline,
        watermark: draft.watermark,
        watermarkOff: draft.watermarkOff,
        whyUs: draft.whyUs.map(({ _key, ...w }) => w),
        colors: draft.colors,
        banners: draft.banners.map(({ _key, ...b }, i) => ({ ...b, order: i })),
        defaultBanner: draft.defaultBanner,
        // Only send terms once they have been touched. An untouched tenant keeps falling back
        // to the starter catalogue; sending [] here would silently wipe their Terms page.
        ...(draft.termsCustomised
          ? { terms: draft.terms.map(({ _key, ...s }, i) => ({ ...s, order: i })) }
          : {}),
        bookingTerms: draft.bookingTerms,
      },
    });
  };

  const loadDefaultTerms = () => {
    if (!defaults?.terms?.length) return;
    set({
      termsCustomised: true,
      terms: defaults.terms.map((s) => ({ ...s, _key: uid(), items: s.items || [] })),
    });
    toast.success('Default terms loaded — edit them, then Save');
  };

  return (
    // The save bar is fixed to the bottom, so the page reserves more room than the bar is
    // tall — otherwise the last section's inputs sit underneath it and cannot be reached.
    // `sm:pt-5`, not `sm:py-5`: a responsive `py-*` sets padding-bottom too, and because its
    // media query is emitted after the plain utilities it silently overrode `pb-44` on every
    // screen wider than 640px. The page then ended level with the save bar, so a row added at
    // the foot of it could not be scrolled out from underneath.
    <div className="px-4 pt-4 pb-44 sm:px-6 sm:pt-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-h1 text-slate-900">Quotation template</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            How your quotation PDF looks — the cover for each destination, your colours and your terms.
            Anything you leave alone keeps its current appearance.
          </p>
        </div>
        {canEdit && (
          <button className="btn-primary" disabled={!dirty || saveMut.isPending} onClick={save}>
            {saveMut.isPending ? <Loader2 size={15} className="animate-spin" /> : null} Save changes
          </button>
        )}
      </div>

      {!canEdit && (
        <div className="card mb-4 flex items-start gap-2 border-sky-200 bg-sky-50 text-[13px] text-sky-900">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>You can see the template, but changing it needs the Organization Profile permission.</span>
        </div>
      )}

      {/* ── 1. Company details ─────────────────────────────────────────── */}
      <div className="card">
        <div className="mb-3">
          <h2 className="text-[15px] font-semibold text-slate-900">1. Company details</h2>
          <p className="text-[12px] text-slate-500">
            Printed in the letterhead at the top and the strip at the bottom of every page, and on the
            closing contact page. Shared with the Organization Profile page — editing either updates both.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <div>
            <span className="label">Logo</span>
            <ImagePicker value={draft.logo} label="Logo" aspect="h-24" onChange={(v) => canEdit && set({ logo: v })} />
          </div>

          <div className="min-w-0 space-y-2.5">
            <div className="grid gap-2.5 sm:grid-cols-2">
              <label className="block">
                <span className="label">Company name</span>
                <input className="input" value={draft.brandName} placeholder="Irshad Travels"
                  disabled={!canEdit} onChange={(e) => set({ brandName: e.target.value })} />
              </label>
              <label className="block">
                <span className="label">Website</span>
                <input className="input" value={draft.website} placeholder="https://www.example.com"
                  disabled={!canEdit} onChange={(e) => set({ website: e.target.value })} />
              </label>
            </div>

            <ListField
              label="Phone numbers"
              hint="The first one is printed on the cover and in the footer."
              values={draft.phones}
              placeholder="+91 44 4567 8900"
              disabled={!canEdit}
              onChange={(phones) => set({ phones })}
            />
            <ListField
              label="Email addresses"
              hint="The first one is printed on the cover and in the footer."
              values={draft.emails}
              placeholder="sales@example.com"
              type="email"
              disabled={!canEdit}
              onChange={(emails) => set({ emails })}
            />

            <label className="block">
              <span className="label">Address</span>
              <textarea
                className="input min-h-[62px] resize-y"
                rows={2}
                value={draft.address}
                placeholder={'2nd Floor, Gemini Towers, 121 Anna Salai\nChennai - 600006'}
                disabled={!canEdit}
                onChange={(e) => set({ address: e.target.value })}
              />
              <span className="mt-1 block text-[11.5px] text-slate-500">
                One line per row. Shown on the closing page as written, and joined with commas in the page footer.
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* ── 2. Layout ──────────────────────────────────────────────────── */}
      <div className="card mt-5">
        <div className="mb-3">
          <h2 className="text-[15px] font-semibold text-slate-900">2. Layout</h2>
          <p className="text-[12px] text-slate-500">
            The shape of the document. Changing this changes every quotation you send from now on.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(defaults?.templates || []).map((t) => (
            <button
              key={t.key}
              type="button"
              disabled={!canEdit}
              onClick={() => set({ template: t.key })}
              aria-pressed={draft.template === t.key}
              className={cn(
                'rounded-xl border p-3.5 text-left transition',
                draft.template === t.key ? 'border-sky-400 bg-sky-50/50 ring-[3px] ring-sky-200' : 'border-slate-200 hover:border-slate-300'
              )}
            >
              <b className="block text-[13.5px] font-semibold text-slate-900">{t.label}</b>
              <p className="mt-0.5 text-[12px] text-slate-600">{t.description}</p>
            </button>
          ))}
        </div>

        {draft.template === 'modern' && (
          <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <label className="block">
              <span className="label">Cover tagline <span className="label-optional">optional</span></span>
              <input
                className="input"
                value={draft.tagline}
                placeholder="Where Every Moment Feels Like Magic"
                disabled={!canEdit}
                onChange={(e) => set({ tagline: e.target.value })}
              />
              <span className="mt-1 block text-[11.5px] text-slate-500">Printed under the destination name on the cover.</span>
            </label>
            <div>
              <span className="label">Watermark <span className="label-optional">optional</span></span>
              <input
                className="input"
                value={draft.watermark}
                placeholder={draft.brandName || 'Your company name'}
                disabled={!canEdit || draft.watermarkOff}
                onChange={(e) => set({ watermark: e.target.value })}
              />
              <label className="mt-1.5 flex items-center gap-2 text-[12px] text-slate-600">
                <input
                  type="checkbox"
                  checked={draft.watermarkOff}
                  disabled={!canEdit}
                  onChange={(e) => set({ watermarkOff: e.target.checked })}
                />
                No watermark at all
              </label>
              <span className="mt-1 block text-[11.5px] text-slate-500">
                Faint repeating text behind each page. Leave empty to use your company name.
              </span>
            </div>
          </div>
        )}
      </div>

      {/* ── 2. Destination banners ─────────────────────────────────────── */}
      <div className="card mt-5">
        <div className="mb-3 flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">3. Cover banner per destination</h2>
            <p className="text-[12px] text-slate-500">
              A Kashmir quote should not go out under an Andaman cover. The banner is matched against the
              trip&rsquo;s destination, then its hotel cities, then the package name.
            </p>
          </div>
          {canEdit && (
            <button
              className="btn-secondary ml-auto"
              onClick={() => set({ banners: [...draft.banners, { _key: addBanner(uid()), label: '', match: '', image: null, order: draft.banners.length }] })}
            ><Plus size={14} /> Add banner</button>
          )}
        </div>

        {!draft.banners.length && (
          <p className="rounded-lg bg-slate-50 px-4 py-6 text-center text-[13px] text-slate-500">
            No banners yet. Add one per destination you sell — the quotation keeps using its current cover until you do.
          </p>
        )}

        <div className="space-y-3">
          {draft.banners.map((b, i) => (
            <div key={b._key} ref={b._key === newBanner ? bannerRef : undefined} className="grid gap-3 rounded-xl border border-slate-200 p-3.5 sm:grid-cols-[220px_1fr]">
              <ImagePicker value={b.image} label={b.label} onChange={(v) => setBanner(b._key, { image: v })} />
              <div className="min-w-0 space-y-2.5">
                <div className="flex items-start gap-2">
                  <label className="min-w-0 flex-1">
                    <span className="label">Name</span>
                    <input
                      className="input"
                      value={b.label || ''}
                      placeholder="Kashmir"
                      disabled={!canEdit}
                      onChange={(e) => setBanner(b._key, { label: e.target.value })}
                    />
                  </label>
                  {canEdit && (
                    <div className="flex shrink-0 flex-col gap-0.5 pt-6">
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === 0} onClick={() => move(draft.banners, i, -1, 'banners')} aria-label="Move up"><ArrowUp size={13} /></button>
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === draft.banners.length - 1} onClick={() => move(draft.banners, i, 1, 'banners')} aria-label="Move down"><ArrowDown size={13} /></button>
                    </div>
                  )}
                  {canEdit && (
                    <button
                      className="shrink-0 rounded p-1 pt-6 text-slate-400 hover:text-red-600"
                      aria-label="Delete banner"
                      onClick={async () => {
                        const okay = await confirm({
                          title: `Delete the "${b.label || 'untitled'}" banner?`,
                          message: 'Quotations for this destination go back to the default cover.',
                          confirmLabel: 'Delete',
                          danger: true,
                        });
                        if (okay) set({ banners: draft.banners.filter((x) => x._key !== b._key) });
                      }}
                    ><Trash2 size={15} /></button>
                  )}
                </div>

                <label className="block">
                  <span className="label">Destination <span className="label-optional">optional — strongest match</span></span>
                  <select
                    className="input"
                    value={b.destination || ''}
                    disabled={!canEdit}
                    onChange={(e) => setBanner(b._key, { destination: e.target.value || null })}
                  >
                    <option value="">Match on words instead</option>
                    {(destQuery.data || []).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
                  </select>
                </label>

                <label className="block">
                  <span className="label">Match these words</span>
                  <input
                    className="input font-mono text-[12.5px]"
                    value={b.match || ''}
                    placeholder="kashmir|srinagar|gulmarg|pahalgam"
                    disabled={!canEdit}
                    onChange={(e) => setBanner(b._key, { match: e.target.value })}
                  />
                  <span className="mt-1 block text-[11.5px] text-slate-500">
                    Separate with <code>|</code>. Matched against the destination and every hotel city, ignoring case.
                  </span>
                </label>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-4 border-t border-slate-100 pt-4">
          <b className="block text-[13px] font-semibold text-slate-900">Default cover</b>
          <p className="mb-2 text-[12px] text-slate-500">Used when a trip matches none of the banners above.</p>
          <div className="max-w-[320px]">
            <ImagePicker value={draft.defaultBanner} label="Default cover" onChange={(v) => set({ defaultBanner: v })} />
          </div>
        </div>
      </div>

      {/* ── 2. Colours ─────────────────────────────────────────────────── */}
      <div className="card mt-5">
        <div className="mb-1">
          <h2 className="text-[15px] font-semibold text-slate-900">4. Colours</h2>
          <p className="text-[12px] text-slate-500">
            Five roles rather than every element, so two choices give a coherent document.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {(defaults?.roles || []).map((role) => (
            <ColorField
              key={role.key}
              role={role}
              value={draft.colors[role.key] || null}
              fallback={defaults.colors[role.key]}
              onChange={(v) => canEdit && set({ colors: { ...draft.colors, [role.key]: v || undefined } })}
            />
          ))}
        </div>
        {canEdit && Object.values(draft.colors).some(Boolean) && (
          <button className="btn-ghost mt-2 text-[12.5px] text-slate-500" onClick={() => set({ colors: {} })}>
            <RotateCcw size={13} /> Reset every colour
          </button>
        )}
      </div>

      {/* ── 3. Terms & conditions ──────────────────────────────────────── */}
      <div className="card mt-5">
        <div className="mb-3 flex flex-wrap items-start gap-3">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">5. Terms &amp; conditions</h2>
            <p className="text-[12px] text-slate-500">
              Printed at the end of every quotation, in this order.
            </p>
          </div>
          {canEdit && (
            <div className="ml-auto flex gap-2">
              {!draft.termsCustomised && (
                <button className="btn-secondary" onClick={loadDefaultTerms}>Start from the defaults</button>
              )}
              <button
                className="btn-secondary"
                onClick={() => set({
                  termsCustomised: true,
                  terms: [...draft.terms, { _key: addTerm(uid()), heading: '', intro: '', items: [''], order: draft.terms.length }],
                })}
              ><Plus size={14} /> Add section</button>
            </div>
          )}
        </div>

        {!draft.termsCustomised && (
          <p className="mb-3 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-[12.5px] text-sky-900">
            Your quotation is currently printing the standard terms
            {defaults?.terms?.length ? ` (${defaults.terms.length} sections)` : ''}. Add a section or start
            from the defaults to make them your own — until then nothing changes.
          </p>
        )}

        <div className="space-y-3">
          {draft.terms.map((s, i) => (
            <div key={s._key} ref={s._key === newTerm ? termRef : undefined} className="rounded-xl border border-slate-200 p-3.5">
              <div className="flex items-start gap-2">
                <label className="min-w-0 flex-1">
                  <span className="label">Heading</span>
                  <input
                    className="input"
                    value={s.heading || ''}
                    placeholder="1. Booking Policy"
                    disabled={!canEdit}
                    onChange={(e) => setTerm(s._key, { heading: e.target.value })}
                  />
                </label>
                {canEdit && (
                  <>
                    <div className="flex shrink-0 flex-col gap-0.5 pt-6">
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === 0} onClick={() => move(draft.terms, i, -1, 'terms')} aria-label="Move up"><ArrowUp size={13} /></button>
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === draft.terms.length - 1} onClick={() => move(draft.terms, i, 1, 'terms')} aria-label="Move down"><ArrowDown size={13} /></button>
                    </div>
                    <button
                      className="shrink-0 rounded p-1 pt-6 text-slate-400 hover:text-red-600"
                      aria-label="Delete section"
                      onClick={async () => {
                        const okay = await confirm({
                          title: `Delete "${s.heading || 'this section'}"?`,
                          message: 'It stops appearing on every future quotation.',
                          confirmLabel: 'Delete',
                          danger: true,
                        });
                        if (okay) set({ terms: draft.terms.filter((x) => x._key !== s._key) });
                      }}
                    ><Trash2 size={15} /></button>
                  </>
                )}
              </div>

              <label className="mt-2.5 block">
                <span className="label">Intro line <span className="label-optional">optional</span></span>
                <input
                  className="input"
                  value={s.intro || ''}
                  placeholder="To confirm your package, please complete the following:"
                  disabled={!canEdit}
                  onChange={(e) => setTerm(s._key, { intro: e.target.value })}
                />
              </label>

              <div className="mt-2.5">
                <span className="label">Points</span>
                <div className="space-y-1.5">
                  {(s.items || []).map((item, ii) => (
                    <div key={ii} className="flex items-start gap-2">
                      <span className="mt-2.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" />
                      <textarea
                        className="input min-h-[38px] flex-1 resize-y"
                        rows={1}
                        value={item}
                        disabled={!canEdit}
                        onChange={(e) => setTerm(s._key, { items: s.items.map((x, k) => (k === ii ? e.target.value : x)) })}
                      />
                      {canEdit && (
                        <button
                          className="mt-1.5 shrink-0 rounded p-1 text-slate-400 hover:text-red-600"
                          aria-label="Remove point"
                          onClick={() => setTerm(s._key, { items: s.items.filter((_, k) => k !== ii) })}
                        ><Trash2 size={13} /></button>
                      )}
                    </div>
                  ))}
                </div>
                {canEdit && (
                  <button
                    className="btn-ghost mt-1.5 text-[12.5px] text-slate-600"
                    onClick={(e) => {
                      // These items have no stable key of their own, so there is nothing to
                      // hand a ref to. The new input renders directly above this button, so
                      // centring the button brings it out from under the fixed save bar.
                      const btn = e.currentTarget;
                      setTerm(s._key, { items: [...(s.items || []), ''] });
                      requestAnimationFrame(() => btn.scrollIntoView({ behavior: 'smooth', block: 'center' }));
                    }}
                  ><Plus size={13} /> Add point</button>
                )}
              </div>
            </div>
          ))}
        </div>

        <label className="mt-4 block border-t border-slate-100 pt-4">
          <span className="label">Booking terms line</span>
          <input
            className="input"
            value={draft.bookingTerms}
            placeholder="50% payment in advance to confirm your package."
            disabled={!canEdit}
            onChange={(e) => set({ bookingTerms: e.target.value })}
          />
          <span className="mt-1 block text-[11.5px] text-slate-500">One sentence, printed directly under the package price.</span>
        </label>
      </div>

      {/* ── 5. Why choose us (modern layout only) ──────────────────────── */}
      {draft.template === 'modern' && (
        <div className="card mt-5">
          <div className="mb-3 flex flex-wrap items-start gap-3">
            <div className="min-w-0">
              <h2 className="text-[15px] font-semibold text-slate-900">6. Why choose us</h2>
              <p className="text-[12px] text-slate-500">Selling points on the closing page, next to your contact details.</p>
            </div>
            {canEdit && (
              <button
                className="btn-secondary ml-auto"
                onClick={() => set({ whyUs: [...draft.whyUs, { _key: addWhy(uid()), title: '', text: '' }] })}
              ><Plus size={14} /> Add point</button>
            )}
          </div>

          {!draft.whyUs.length && (
            <p className="rounded-lg bg-slate-50 px-4 py-5 text-center text-[13px] text-slate-500">
              No points yet. The closing page simply omits this block until you add one.
            </p>
          )}

          <div className="space-y-2">
            {draft.whyUs.map((w) => (
              <div key={w._key} ref={w._key === newWhy ? whyRef : undefined} className="flex items-start gap-2">
                <input
                  className="input w-[200px] shrink-0"
                  value={w.title || ''}
                  placeholder="Curated Getaways"
                  disabled={!canEdit}
                  onChange={(e) => set({ whyUs: draft.whyUs.map((x) => (x._key === w._key ? { ...x, title: e.target.value } : x)) })}
                />
                <input
                  className="input min-w-0 flex-1"
                  value={w.text || ''}
                  placeholder="Designed for groups to enjoy the destination at its best."
                  disabled={!canEdit}
                  onChange={(e) => set({ whyUs: draft.whyUs.map((x) => (x._key === w._key ? { ...x, text: e.target.value } : x)) })}
                />
                {canEdit && (
                  <button
                    className="mt-1.5 shrink-0 rounded p-1 text-slate-400 hover:text-red-600"
                    aria-label="Remove point"
                    onClick={() => set({ whyUs: draft.whyUs.filter((x) => x._key !== w._key) })}
                  ><Trash2 size={14} /></button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* The page is taller than a viewport, so the Save button follows you down it. */}
      {canEdit && dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-5xl items-center gap-3">
            <span className="text-[12.5px] text-slate-600">You have unsaved changes.</span>
            <div className="ml-auto flex gap-2">
              <button className="btn-secondary" onClick={() => setDraft(JSON.parse(baseline))}>Discard</button>
              <button className="btn-primary" disabled={saveMut.isPending} onClick={save}>
                {saveMut.isPending ? <Loader2 size={15} className="animate-spin" /> : null} Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
