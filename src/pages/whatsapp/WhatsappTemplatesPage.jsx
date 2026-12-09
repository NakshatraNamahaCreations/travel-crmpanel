import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  MessageCircle, Plus, Search, Copy, Trash2, RotateCcw, Save, Link2, AlertTriangle,
} from 'lucide-react';
import { whatsappTemplatesApi } from '../../api/whatsappTemplates.js';
import { TEMPLATE_SOURCES, SOURCE_GROUPS, resolveSource, renderBody } from '../../lib/templateSources.js';
import { whatsappToHtml } from '../../lib/shareContent.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';

const STAGE_LABELS = { quote: 'Quotation', payment: 'Payments', booking: 'Booking & Travel', other: 'Other' };
const STAGE_ORDER = ['quote', 'payment', 'booking', 'other'];
const DOC_KINDS = [
  { value: '', label: 'No document link' },
  { value: 'quote', label: 'Quotation / package' },
  { value: 'receipt', label: 'Payment receipt' },
  { value: 'invoice', label: 'GST invoice' },
  { value: 'voucher', label: 'Travel documents' },
];

// Stand-in trip used for the editor's preview, so a template can be checked
// without opening a real trip.
const SAMPLE_CTX = {
  query: {
    queryNumber: 1042,
    guest: { salutation: 'Mr.', name: 'Arjun Mehta', email: 'arjun.mehta@example.com', phones: [{ countryCode: '91', number: '9840012121', isPrimary: true }] },
    destinations: [{ name: 'Maldives' }],
    startDate: new Date(Date.now() + 21 * 864e5),
    nights: 4,
    pax: { adults: 2, children: [{ age: 8 }] },
  },
  quote: {
    startDate: new Date(Date.now() + 21 * 864e5),
    nights: 4,
    pricing: { total: 284500 },
    selectedPackageIndex: 0,
    packages: [{
      name: 'Maldives Honeymoon Escape',
      sellingPrice: 284500,
      hotels: [{ hotelName: 'Coral Bay Water Villas' }, { hotelName: 'Azure Sands Maldives' }],
      activities: [{ name: 'Malé to Maafushi Transfer', ticketType: 'Shared Speedboat' }],
    }],
  },
  booking: { bookingNumber: 7100042, totalAmount: 284500, paidAmount: 71125 },
  installment: { installmentNumber: 3800021, amount: 213375, paidAmount: 71125, paidOn: new Date(), dueDate: new Date(Date.now() + 7 * 864e5) },
  invoice: { invoiceNumber: 118, invoiceDate: new Date(), amount: 74681 },
  links: {
    quotation_link: 'https://example.com/q/ab12cd', booking_link: 'https://example.com/b/ef34gh',
    receipt_link: 'https://example.com/r/ij56kl', invoice_link: 'https://example.com/i/mn78op',
    document_link: 'https://example.com/d/qr90st', payment_link: 'https://example.com/pay/uv12wx',
    review_link: 'https://example.com/review',
  },
};

const EMPTY = { key: '', label: '', name: '', stage: 'quote', body: '', variables: [], needs: { kind: '', as: '' }, isActive: true };

const placeholdersIn = (body) => [...new Set([...String(body || '').matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))];

export default function WhatsappTemplatesPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canWrite = can('whatsapp.create') || can('whatsapp.edit');

  const { data: res, isLoading } = useQuery({
    queryKey: ['whatsapp-templates'],
    queryFn: () => whatsappTemplatesApi.list({ limit: 200 }),
  });
  const templates = res?.data || [];
  const { data: meta } = useQuery({ queryKey: ['whatsapp-template-meta'], queryFn: whatsappTemplatesApi.meta });

  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [search, setSearch] = useState('');

  // Open the first template once the list arrives, so the editor is never a
  // blank slate on a page that already has content.
  useEffect(() => {
    if (!selectedId && templates.length) setSelectedId(templates[0]._id);
  }, [templates, selectedId]);

  const selected = templates.find((t) => t._id === selectedId) || null;
  useEffect(() => {
    setDraft(selected ? { ...selected, needs: { kind: selected.needs?.kind || '', as: selected.needs?.as || '' } } : null);
  }, [selected]);

  const missingDefaults = useMemo(() => {
    const have = new Set(templates.map((t) => t.key));
    return (meta?.defaults || []).filter((d) => !have.has(d.key));
  }, [meta, templates]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return templates.filter((t) => !q || `${t.label} ${t.name} ${t.key}`.toLowerCase().includes(q));
  }, [templates, search]);

  const grouped = useMemo(() => {
    const by = {};
    for (const t of filtered) (by[t.stage] ||= []).push(t);
    return STAGE_ORDER.filter((s) => by[s]?.length).map((s) => [s, by[s]]);
  }, [filtered]);

  const refresh = () => qc.invalidateQueries({ queryKey: ['whatsapp-templates'] });

  const saveMut = useMutation({
    mutationFn: (payload) => (payload._id
      ? whatsappTemplatesApi.update(payload._id, payload)
      : whatsappTemplatesApi.create(payload)),
    onSuccess: (saved) => { toast.success('Template saved'); setSelectedId(saved._id); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });
  const deleteMut = useMutation({
    mutationFn: (id) => whatsappTemplatesApi.remove(id),
    onSuccess: () => { toast.success('Template deleted'); setSelectedId(null); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });
  const dupMut = useMutation({
    mutationFn: (id) => whatsappTemplatesApi.duplicate(id),
    onSuccess: (copy) => { toast.success('Copied — switched off until you turn it on'); setSelectedId(copy._id); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });
  const seedMut = useMutation({
    mutationFn: whatsappTemplatesApi.seedDefaults,
    onSuccess: (r) => { toast.success(r.added ? `${r.added} default template(s) restored` : 'Nothing to restore'); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });

  const set = (patch) => setDraft((d) => ({ ...d, ...patch }));

  const startNew = () => {
    setSelectedId(null);
    setDraft({ ...EMPTY });
  };

  // The body is the source of truth for which variables exist; the rows below
  // only decide where each one's value comes from.
  const bodyVars = placeholdersIn(draft?.body);
  const varSource = (name) => draft?.variables?.find((v) => v.name === name)?.source || 'manual';
  const varFallback = (name) => draft?.variables?.find((v) => v.name === name)?.fallback || '';
  const setVar = (name, patch) => {
    const rest = (draft.variables || []).filter((v) => v.name !== name);
    const cur = (draft.variables || []).find((v) => v.name === name) || { name, source: 'manual' };
    set({ variables: [...rest, { ...cur, ...patch }] });
  };

  const previewValues = useMemo(() => {
    const out = {};
    for (const name of bodyVars) {
      const src = varSource(name);
      out[name] = (src === 'manual' ? '' : resolveSource(src, SAMPLE_CTX)) || varFallback(name) || `{{${name}}}`;
    }
    return out;
  }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps

  const unmapped = bodyVars.filter((n) => varSource(n) === 'manual');

  const insertVar = (name) => {
    const token = `{{${name}}}`;
    set({ body: `${draft.body || ''}${draft.body?.endsWith(' ') || !draft.body ? '' : ' '}${token}` });
  };

  const canSave = draft?.label?.trim() && draft?.body?.trim();

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">WhatsApp Templates</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {templates.length} template{templates.length === 1 ? '' : 's'} · the copy your team sends guests at each stage of a trip
          </p>
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            {missingDefaults.length > 0 && (
              <button className="btn-secondary" onClick={() => seedMut.mutate()} disabled={seedMut.isPending}>
                <RotateCcw size={14} /> Restore {missingDefaults.length} default{missingDefaults.length === 1 ? '' : 's'}
              </button>
            )}
            <button className="btn-primary" onClick={startNew}><Plus size={15} /> New Template</button>
          </div>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        {/* ---- list ---- */}
        <div className="card card-flush overflow-hidden">
          <div className="border-b border-slate-200 p-3">
            <div className="flex items-center gap-2 rounded-lg bg-slate-100 px-3 py-2">
              <Search size={14} className="shrink-0 text-slate-400" />
              <input
                className="w-full bg-transparent text-sm outline-none placeholder:text-slate-400"
                placeholder="Search templates…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="max-h-[70vh] overflow-y-auto">
            {isLoading && <p className="p-6 text-center text-sm text-slate-400">Loading…</p>}
            {!isLoading && !filtered.length && (
              <p className="p-6 text-center text-sm text-slate-400">
                {templates.length ? 'No template matches that search.' : 'No templates yet — create one, or restore the defaults.'}
              </p>
            )}
            {grouped.map(([stage, items]) => (
              <div key={stage}>
                <p className="bg-slate-50/80 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  {STAGE_LABELS[stage] || stage}
                </p>
                {items.map((t) => (
                  <button
                    key={t._id}
                    onClick={() => setSelectedId(t._id)}
                    className={cn(
                      'flex w-full items-start gap-2.5 border-b border-slate-100 px-4 py-3 text-left last:border-0 hover:bg-slate-50',
                      t._id === selectedId && 'bg-brand-50/70 hover:bg-brand-50/70'
                    )}
                  >
                    <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', t.isActive ? 'bg-emerald-500' : 'bg-slate-300')} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-semibold text-slate-900">{t.label}</span>
                      <span className="block truncate font-mono text-[11px] text-slate-400">{t.name}</span>
                    </span>
                    {t.needs?.kind && <Link2 size={12} className="mt-1 shrink-0 text-slate-300" />}
                  </button>
                ))}
              </div>
            ))}
          </div>
        </div>

        {/* ---- editor ---- */}
        {!draft ? (
          <div className="card flex min-h-[320px] items-center justify-center text-center">
            <div>
              <MessageCircle size={28} className="mx-auto text-slate-300" />
              <p className="mt-3 text-sm text-slate-500">Pick a template on the left, or create a new one.</p>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="card space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label">Template name (shown to your team)</label>
                  <input className="input" value={draft.label} onChange={(e) => set({ label: e.target.value })} placeholder="e.g. Quotation Sent" disabled={!canWrite} />
                </div>
                <div>
                  <label className="label">Template ID</label>
                  <input className="input font-mono text-[13px]" value={draft.name} onChange={(e) => set({ name: e.target.value })} placeholder="quotation_sent" disabled={!canWrite} />
                  <p className="mt-1 text-[11px] text-slate-400">A short internal ID, e.g. <span className="font-mono">quotation_sent</span>. Only if you send through Gallabox must it match the approved template name there.</p>
                </div>
                <div>
                  <label className="label">Stage</label>
                  <select className="input" value={draft.stage} onChange={(e) => set({ stage: e.target.value })} disabled={!canWrite}>
                    {STAGE_ORDER.map((s) => <option key={s} value={s}>{STAGE_LABELS[s]}</option>)}
                  </select>
                </div>
                <div>
                  <label className="label">Attach a customer document link</label>
                  <select
                    className="input"
                    value={draft.needs?.kind || ''}
                    onChange={(e) => set({ needs: { kind: e.target.value, as: e.target.value ? (draft.needs?.as || 'quotation_link') : '' } })}
                    disabled={!canWrite}
                  >
                    {DOC_KINDS.map((k) => <option key={k.value} value={k.value}>{k.label}</option>)}
                  </select>
                  {draft.needs?.kind && (
                    <input
                      className="input mt-2 font-mono text-[13px]"
                      value={draft.needs.as || ''}
                      onChange={(e) => set({ needs: { ...draft.needs, as: e.target.value } })}
                      placeholder="Placeholder the link fills, e.g. quotation_link"
                      disabled={!canWrite}
                    />
                  )}
                </div>
              </div>

              <label className="flex w-fit cursor-pointer items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={!!draft.isActive} onChange={(e) => set({ isActive: e.target.checked })} disabled={!canWrite} />
                Available to send
              </label>
            </div>

            <div className="card space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="label mb-0">Message</label>
                <span className="text-[11px] text-slate-400">{(draft.body || '').length} characters</span>
              </div>
              <textarea
                className="input min-h-[220px] font-mono text-[13px] leading-relaxed"
                value={draft.body}
                onChange={(e) => set({ body: e.target.value })}
                placeholder={'Hi {{customer_name}} 👋\n\nYour quotation is ready: {{quotation_link}}'}
                disabled={!canWrite}
              />
              {canWrite && (
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">Insert a variable</p>
                  <div className="flex flex-wrap gap-1.5">
                    {TEMPLATE_SOURCES.filter((s) => s.key !== 'manual').map((s) => (
                      <button
                        key={s.key}
                        type="button"
                        onClick={() => insertVar(s.key)}
                        title={s.label}
                        className="rounded-md border border-slate-200 bg-white px-2 py-1 font-mono text-[11px] text-slate-600 transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                      >
                        {`{{${s.key}}}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {bodyVars.length > 0 && (
              <div className="card card-flush overflow-hidden">
                <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-3">
                  <p className="text-sm font-semibold text-slate-900">Variables</p>
                  {unmapped.length > 0 && (
                    <span className="flex items-center gap-1.5 text-[11px] text-amber-600">
                      <AlertTriangle size={12} /> {unmapped.length} typed in by hand each send
                    </span>
                  )}
                </div>
                <table className="w-full border-collapse text-[13px]">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                      <th className="px-4 py-2">Placeholder</th>
                      <th className="px-4 py-2">Filled from</th>
                      <th className="px-4 py-2">If empty, use</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bodyVars.map((name) => (
                      <tr key={name} className="border-b border-slate-100 last:border-0">
                        <td className="px-4 py-2 font-mono text-[12px] text-slate-700">{`{{${name}}}`}</td>
                        <td className="px-4 py-2">
                          <select
                            className="input py-1.5 text-[13px]"
                            value={varSource(name)}
                            onChange={(e) => setVar(name, { source: e.target.value })}
                            disabled={!canWrite}
                          >
                            {SOURCE_GROUPS.map((g) => (
                              <optgroup key={g} label={g}>
                                {TEMPLATE_SOURCES.filter((s) => s.group === g).map((s) => (
                                  <option key={s.key} value={s.key}>{s.label}</option>
                                ))}
                              </optgroup>
                            ))}
                          </select>
                        </td>
                        <td className="px-4 py-2">
                          <input
                            className="input py-1.5 text-[13px]"
                            value={varFallback(name)}
                            onChange={(e) => setVar(name, { fallback: e.target.value })}
                            placeholder="—"
                            disabled={!canWrite}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="card">
              <p className="label">Preview <span className="font-normal text-slate-400">— with sample trip data</span></p>
              <div className="rounded-lg bg-slate-100 p-3">
                <div
                  className="whitespace-pre-wrap rounded-lg bg-[#dcf8c6] p-3 text-[13px] leading-relaxed text-slate-800 shadow-sm"
                  dangerouslySetInnerHTML={{ __html: whatsappToHtml(renderBody(draft.body, previewValues)) }}
                />
              </div>
            </div>

            {canWrite && (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex gap-2">
                  {draft._id && (
                    <>
                      <button className="btn-secondary" onClick={() => dupMut.mutate(draft._id)} disabled={dupMut.isPending}>
                        <Copy size={14} /> Duplicate
                      </button>
                      <button
                        className="btn-secondary text-red-600 hover:bg-red-50"
                        onClick={() => { if (confirm(`Delete "${draft.label}"? This cannot be undone.`)) deleteMut.mutate(draft._id); }}
                        disabled={deleteMut.isPending}
                      >
                        <Trash2 size={14} /> Delete
                      </button>
                    </>
                  )}
                </div>
                <button className="btn-primary disabled:opacity-50" onClick={() => saveMut.mutate(draft)} disabled={!canSave || saveMut.isPending}>
                  <Save size={14} /> {saveMut.isPending ? 'Saving…' : draft._id ? 'Save changes' : 'Create template'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
