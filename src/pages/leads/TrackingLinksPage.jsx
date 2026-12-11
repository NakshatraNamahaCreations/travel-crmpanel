import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import Pagination, { useClientPage } from '../../components/ui/Pagination.jsx';
import {
  Check, Copy, Link2, Megaphone, Save, Trash2, Wallet,
} from 'lucide-react';
import { trackingLinkApi, adSpendApi } from '../../api/leads.js';
import { LINK_DESTINATIONS } from '../../config/leadChannels.js';
import ChannelBadge, { ChannelIcon } from '../../components/leads/ChannelBadge.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { useDebounced } from '../../hooks/useDebounced.js';
import { money } from '../../lib/pricing.js';
import { cn } from '../../lib/cn.js';

const EMPTY_FORM = { targetUrl: '', name: '', service: '', city: '', version: '' };

const errText = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';

const copy = (text, what = 'Copied') => {
  if (!text) return;
  navigator.clipboard.writeText(text).then(
    () => toast.success(what),
    () => toast.error('Copy failed — your browser blocked clipboard access')
  );
};

// '2026-11' → 'Nov 26'. Built by hand so a bad month string degrades to itself
// instead of rendering "Invalid Date".
const monthLabel = (m) => {
  const [y, mo] = String(m || '').split('-');
  const d = new Date(Number(y), Number(mo) - 1, 1);
  if (Number.isNaN(d.getTime())) return m;
  return `${d.toLocaleString('en-IN', { month: 'short' })} ${String(y).slice(2)}`;
};

/** One of the six places a link can be shared. Destinations carry their own icon and
 *  colour (they are not channels — the channel is what the preview resolves them to). */
function DestinationTile({ dest, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(dest.key)}
      aria-pressed={selected}
      className={cn(
        'flex items-center gap-2.5 rounded-xl border p-3 text-left transition-all',
        selected
          ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-200'
          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
      )}
    >
      <span
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-[15px] font-bold text-white"
        style={{ background: dest.color }}
        aria-hidden="true"
      >
        {dest.icon}
      </span>
      <span className="min-w-0">
        <span className="block text-[13px] font-semibold text-slate-900">{dest.label}</span>
        <span className="block text-[11px] text-slate-400">
          {dest.autoTemplate ? 'can be automatic' : 'one link per campaign'}
        </span>
      </span>
    </button>
  );
}

export default function TrackingLinksPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canEdit = can('leads.edit');

  const [destination, setDestination] = useState(LINK_DESTINATIONS[0].key);
  const [form, setForm] = useState(EMPTY_FORM);
  const [label, setLabel] = useState('');
  const [labelDirty, setLabelDirty] = useState(false);
  // Pending ad-spend edits, keyed `${channel}:${month}`, so a cell stays editable
  // while its save is in flight and the refetched row can take over afterwards.
  const [spendDraft, setSpendDraft] = useState({});

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));

  // The whole form is debounced as one object: its identity only changes when a
  // field actually changes, so this is one preview call ~400ms after typing stops.
  const debouncedForm = useDebounced(form, 400);
  const previewBody = { destination, ...debouncedForm };
  const canPreview = !!destination && !!debouncedForm.targetUrl.trim();

  const previewQ = useQuery({
    queryKey: ['tracking-link-preview', previewBody],
    queryFn: () => trackingLinkApi.preview(previewBody),
    enabled: canPreview,
  });

  const linksQ = useQuery({
    queryKey: ['tracking-links'],
    queryFn: () => trackingLinkApi.list(),
  });

  const spendQ = useQuery({
    queryKey: ['lead-ad-spend', 6],
    queryFn: () => adSpendApi.list({ months: 6 }),
  });

  const createMut = useMutation({
    mutationFn: (payload) => trackingLinkApi.create(payload),
    onSuccess: () => {
      toast.success('Link saved');
      setLabel('');
      setLabelDirty(false);
      qc.invalidateQueries({ queryKey: ['tracking-links'] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  const removeMut = useMutation({
    mutationFn: (id) => trackingLinkApi.remove(id),
    onSuccess: () => {
      toast.success('Link deleted');
      qc.invalidateQueries({ queryKey: ['tracking-links'] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  const spendMut = useMutation({
    mutationFn: (payload) => adSpendApi.save(payload),
    onSuccess: (_row, payload) => {
      setSpendDraft((d) => {
        const next = { ...d };
        delete next[`${payload.channel}:${payload.month}`];
        return next;
      });
      qc.invalidateQueries({ queryKey: ['lead-ad-spend', 6] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  // The list endpoint returns the array of links; tolerate an enveloped
  // { items } shape too so a paging change later does not blank the table.
  const links = useMemo(() => {
    const d = linksQ.data;
    if (Array.isArray(d)) return d;
    return d?.items || [];
  }, [linksQ.data]);
  const pg = useClientPage(links, 20);

  const preview = previewQ.data || null;
  const params = preview?.params || [];
  const baseUrl = preview?.url ? String(preview.url).split('?')[0] : '';
  const selectedDest = LINK_DESTINATIONS.find((d) => d.key === destination);
  const effectiveLabel = labelDirty ? label : form.name;

  const months = spendQ.data?.months || [];
  const spendRows = spendQ.data?.rows || [];
  const spendTotals = spendQ.data?.totals || {};
  const spendCurrency = spendQ.data?.currency || 'INR';

  const cellValue = (row, month) => {
    const key = `${row.channel}:${month}`;
    if (key in spendDraft) return spendDraft[key];
    const v = row.byMonth?.[month];
    return v === 0 || v ? String(v) : '';
  };

  const commitSpend = (row, month) => {
    const key = `${row.channel}:${month}`;
    if (!(key in spendDraft)) return;
    const raw = spendDraft[key];
    const amount = raw === '' ? 0 : Number(raw);
    if (Number.isNaN(amount) || amount < 0) {
      toast.error('Enter the amount as a plain number, e.g. 48000');
      setSpendDraft((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
      return;
    }
    if (amount === Number(row.byMonth?.[month] || 0)) {
      setSpendDraft((d) => {
        const next = { ...d };
        delete next[key];
        return next;
      });
      return;
    }
    spendMut.mutate({ channel: row.channel, month, amount });
  };

  const saveLink = () => {
    if (!effectiveLabel.trim()) {
      toast.error('Give the link a name you will recognise later');
      return;
    }
    createMut.mutate({ destination, ...form, label: effectiveLabel.trim() });
  };

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Tracking Links</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Build a link that remembers where a guest came from, so every lead it brings can be
            traced back to the ad, post or flyer that earned it.
          </p>
        </div>
      </div>

      {/* ── Step 1 ─────────────────────────────────────────────────────────── */}
      <div className="card mb-5">
        <div className="mb-3 flex items-baseline gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-[12px] font-bold text-white">1</span>
          <div>
            <p className="text-h4 text-slate-900">Where will you share it?</p>
            <p className="text-[12px] text-slate-500">
              This decides which channel the leads are counted under.
            </p>
          </div>
        </div>
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {LINK_DESTINATIONS.map((d) => (
            <DestinationTile key={d.key} dest={d} selected={d.key === destination} onSelect={setDestination} />
          ))}
        </div>
      </div>

      {/* ── Step 2 ─────────────────────────────────────────────────────────── */}
      <div className="card mb-5">
        <div className="mb-3 flex items-baseline gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-[12px] font-bold text-white">2</span>
          <div>
            <p className="text-h4 text-slate-900">Describe the campaign</p>
            <p className="text-[12px] text-slate-500">
              Plain words are fine — the tags underneath are built for you.
            </p>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="tl-target">Page to send people to</label>
            <input
              id="tl-target"
              className="input"
              value={form.targetUrl}
              onChange={(e) => set({ targetUrl: e.target.value })}
              placeholder="https://yoursite.com/maldives-packages"
              inputMode="url"
            />
            <p className="mt-1 text-[11px] text-slate-400">The full address, starting with https://</p>
          </div>
          <div>
            <label className="label" htmlFor="tl-name">Campaign name</label>
            <input
              id="tl-name"
              className="input"
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              placeholder="Diwali offer"
            />
          </div>
          <div>
            <label className="label" htmlFor="tl-service">Service</label>
            <input
              id="tl-service"
              className="input"
              value={form.service}
              onChange={(e) => set({ service: e.target.value })}
              placeholder="Maldives package"
            />
          </div>
          <div>
            <label className="label" htmlFor="tl-city">City</label>
            <input
              id="tl-city"
              className="input"
              value={form.city}
              onChange={(e) => set({ city: e.target.value })}
              placeholder="Chennai"
            />
          </div>
          <div>
            <label className="label" htmlFor="tl-version">
              Which version <span className="label-optional">(optional)</span>
            </label>
            <input
              id="tl-version"
              className="input"
              value={form.version}
              onChange={(e) => set({ version: e.target.value })}
              placeholder="Reel A"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              Use this when two ads point at the same page and you want to compare them.
            </p>
          </div>
        </div>
      </div>

      {/* ── Step 3 ─────────────────────────────────────────────────────────── */}
      <div className="card mb-6">
        <div className="mb-3 flex items-baseline gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-600 text-[12px] font-bold text-white">3</span>
          <div>
            <p className="text-h4 text-slate-900">Copy and use</p>
            <p className="text-[12px] text-slate-500">
              Share this instead of the plain page address.
            </p>
          </div>
        </div>

        {!canPreview ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            Add the page address above and your link will appear here.
          </p>
        ) : previewQ.isLoading ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-400">
            Building your link…
          </p>
        ) : previewQ.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-semibold">That link could not be built.</p>
            <p className="mt-0.5">{errText(previewQ.error)}</p>
            <button type="button" className="btn-secondary mt-3" onClick={() => previewQ.refetch()}>
              Try again
            </button>
          </div>
        ) : !preview ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            Nothing to preview yet.
          </p>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-slate-900 p-3.5 shadow-inner">
              <p className="break-all font-mono text-[12px] leading-relaxed">
                <span className="text-slate-100">{baseUrl}</span>
                {params.map(([k, v], i) => (
                  <span key={`${k}-${i}`}>
                    <span className="text-slate-500">{i === 0 ? '?' : '&'}</span>
                    <span className="text-sky-300">{k}</span>
                    <span className="text-slate-500">=</span>
                    <span className="text-amber-200">{v}</span>
                  </span>
                ))}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="button" className="btn-secondary" onClick={() => copy(preview.url, 'Link copied')}>
                <Copy size={14} /> Copy link
              </button>
              {preview.destination?.channel && (
                <span className="inline-flex items-center gap-2 text-[12px] text-slate-500">
                  Counts as <ChannelBadge channel={preview.destination.channel} />
                </span>
              )}
            </div>

            {preview.hint && (
              <p className="flex items-start gap-2 rounded-lg bg-slate-50 p-3 text-[12.5px] text-slate-600">
                <Check size={14} className="mt-0.5 shrink-0 text-emerald-600" />
                {preview.hint}
              </p>
            )}

            {preview.campaign && (
              <p className="text-[12px] text-slate-500">
                Campaign tag: <span className="font-mono text-slate-700">{preview.campaign}</span>
                {preview.shortUrlExample && (
                  <>
                    {' · '}short link will look like{' '}
                    <span className="font-mono text-slate-700">{preview.shortUrlExample}</span>
                  </>
                )}
              </p>
            )}

            {preview.platformTemplate && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5">
                <p className="flex items-center gap-2 text-[13px] font-bold text-amber-900">
                  <Megaphone size={14} className="shrink-0" />
                  {preview.platformTemplate.label}
                </p>
                <p className="mt-1 text-[12.5px] text-amber-800">{preview.platformTemplate.where}</p>
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <code className="min-w-0 flex-1 break-all rounded-lg bg-white/80 px-2.5 py-2 font-mono text-[11.5px] text-slate-700">
                    {preview.platformTemplate.value}
                  </code>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => copy(preview.platformTemplate.value, 'Template copied')}
                  >
                    <Copy size={14} /> Copy
                  </button>
                </div>
                <p className="mt-2 text-[12px] text-amber-800">
                  Paste this once into the ad account and the platform fills in the campaign and ad
                  names itself, so you never need a separate link for every ad.
                </p>
              </div>
            )}

            {canEdit && (
              <div className="flex flex-wrap items-end gap-3 border-t border-slate-100 pt-4">
                <div className="min-w-[200px] flex-1">
                  <label className="label" htmlFor="tl-label">Save this link as</label>
                  <input
                    id="tl-label"
                    className="input"
                    value={effectiveLabel}
                    onChange={(e) => { setLabel(e.target.value); setLabelDirty(true); }}
                    placeholder={form.name || 'Diwali offer — Instagram'}
                  />
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={saveLink}
                  disabled={createMut.isPending || !effectiveLabel.trim()}
                >
                  <Save size={14} /> {createMut.isPending ? 'Saving…' : 'Save link'}
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Saved links ────────────────────────────────────────────────────── */}
      <div className="mb-2 flex flex-wrap items-end justify-between gap-2">
        <h2 className="text-h3 text-slate-900">Your links and what they brought</h2>
        <p className="text-[12px] text-slate-500">
          {selectedDest ? `Building for: ${selectedDest.label}` : ''}
        </p>
      </div>

      {linksQ.isError ? (
        <div className="card mb-6 border-red-200 bg-red-50 text-sm text-red-700">
          <p className="font-semibold">Your saved links could not be loaded.</p>
          <p className="mt-0.5">{errText(linksQ.error)}</p>
          <button type="button" className="btn-secondary mt-3" onClick={() => linksQ.refetch()}>Try again</button>
        </div>
      ) : (
        <div className="card card-flush rt-wrap mb-6 overflow-x-auto">
          <table className="rt w-full text-sm">
            <thead className="bg-slate-100 text-left text-xs font-semibold tracking-normal text-slate-600">
              <tr>
                <th className="px-4 py-3">Link</th>
                <th className="px-4 py-3">Counts as</th>
                <th className="px-4 py-3 text-right">Clicks</th>
                <th className="px-4 py-3 text-right">Leads</th>
                <th className="px-4 py-3 text-right">Conversion</th>
                <th className="px-4 py-3 text-right">Revenue</th>
                <th className="px-4 py-3">Short link</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {linksQ.isLoading ? (
                <tr><td colSpan={8} className="py-12 text-center text-slate-400">Loading…</td></tr>
              ) : links.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-sm text-slate-500">
                    No saved links yet. Build one above and press “Save link” — then every lead it
                    brings shows up on this row.
                  </td>
                </tr>
              ) : (
                pg.pageRows.map((l) => (
                  <tr key={l._id} className={cn('hover:bg-slate-50', l.isActive === false && 'opacity-60')}>
                    <td data-card="title" className="px-4 py-3">
                      <div className="font-medium text-slate-900">{l.label || '—'}</div>
                      <div className="break-all text-[11px] text-slate-400">{l.campaign || l.targetUrl}</div>
                    </td>
                    <td data-th="Counts as" className="px-4 py-3">
                      {l.channel ? <ChannelBadge channel={l.channel} /> : <span className="text-slate-400">—</span>}
                    </td>
                    <td data-th="Clicks" className="px-4 py-3 text-right tabular-nums text-slate-700">{l.clicks ?? 0}</td>
                    <td data-th="Leads" className="px-4 py-3 text-right tabular-nums text-slate-700">{l.leads ?? 0}</td>
                    <td data-th="Conversion" className="px-4 py-3 text-right tabular-nums text-slate-700">
                      {l.conversion ?? 0}
                      {l.leads > 0 && (
                        <span className="ml-1.5 text-[11px] text-slate-400">
                          {Math.round(((l.conversion || 0) / l.leads) * 100)}%
                        </span>
                      )}
                    </td>
                    <td data-th="Revenue" className="px-4 py-3 text-right font-semibold tabular-nums text-slate-900">
                      {money(l.revenue || 0)}
                    </td>
                    <td data-th="Short link" className="px-4 py-3">
                      <span className="inline-flex max-w-full items-center gap-1.5">
                        <span className="min-w-0 break-all font-mono text-[11.5px] text-slate-600">
                          {l.shortUrl || l.url}
                        </span>
                        <button
                          type="button"
                          className="shrink-0 text-slate-400 transition-colors hover:text-brand-600"
                          title="Copy this link"
                          onClick={() => copy(l.shortUrl || l.url, 'Link copied')}
                        >
                          <Copy size={13} />
                        </button>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {canEdit && (
                        <button
                          type="button"
                          className="text-slate-400 transition-colors hover:text-red-600"
                          title="Delete this link"
                          disabled={removeMut.isPending}
                          onClick={() => {
                            if (confirm(`Delete "${l.label}"? Clicks already counted stay on the reports, but the link stops working.`)) {
                              removeMut.mutate(l._id);
                            }
                          }}
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
          <div className="pb-4"><Pagination page={pg.page} totalPages={pg.totalPages} onChange={pg.setPage} /></div>
        </div>
      )}

      {/* ── Ad spend ───────────────────────────────────────────────────────── */}
      <div className="card">
        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-h3 text-slate-900">
            <Wallet size={16} className="text-slate-400" /> Ad spend
          </h2>
          <span className="text-[12px] text-slate-400">Amounts in {spendCurrency}</span>
        </div>
        <p className="mb-3 text-[12.5px] text-slate-500">
          Lead volume without cost tells you which channel is loudest, not which one is worth the
          money.
        </p>

        {spendQ.isError ? (
          <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            <p className="font-semibold">Ad spend could not be loaded.</p>
            <p className="mt-0.5">{errText(spendQ.error)}</p>
            <button type="button" className="btn-secondary mt-3" onClick={() => spendQ.refetch()}>Try again</button>
          </div>
        ) : spendQ.isLoading ? (
          <p className="py-10 text-center text-sm text-slate-400">Loading…</p>
        ) : !spendRows.length || !months.length ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            No channels to fill in yet. Once your paid channels are set up, their monthly spend goes
            here.
          </p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4">
            <table className="w-full min-w-[520px] border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th className="py-2 pr-3">Channel</th>
                  {months.map((m) => (
                    <th key={m} className="px-2 py-2 text-right">{monthLabel(m)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {spendRows.map((row) => {
                  const editable = !!row.paid || row.channel === 'offline';
                  return (
                    <tr key={row.channel} className="border-b border-slate-100 last:border-0">
                      <td className="py-2 pr-3">
                        <span className="flex items-center gap-2 whitespace-nowrap">
                          <ChannelIcon channel={row.channel} size="sm" />
                          <span className="text-[13px] font-medium text-slate-800">{row.label}</span>
                        </span>
                      </td>
                      {months.map((m) => (
                        <td key={m} className="px-1 py-1.5 text-right">
                          {!editable ? (
                            <span
                              className="inline-block cursor-help px-2 text-slate-300"
                              title={`${row.label} costs nothing per lead, so there is no spend to enter.`}
                            >
                              —
                            </span>
                          ) : canEdit ? (
                            <input
                              className="input w-[92px] py-1.5 text-right text-[12.5px] tabular-nums"
                              inputMode="numeric"
                              value={cellValue(row, m)}
                              placeholder="0"
                              aria-label={`${row.label} spend for ${monthLabel(m)}`}
                              onChange={(e) => setSpendDraft((d) => ({ ...d, [`${row.channel}:${m}`]: e.target.value }))}
                              onBlur={() => commitSpend(row, m)}
                            />
                          ) : (
                            <span className="px-2 tabular-nums text-slate-700">
                              {money(row.byMonth?.[m] || 0, spendCurrency)}
                            </span>
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 text-[12px] font-semibold text-slate-700">
                  <td className="py-2.5 pr-3">Total</td>
                  {months.map((m) => (
                    <td key={m} className="px-2 py-2.5 text-right tabular-nums">
                      {money(spendTotals[m] || 0, spendCurrency)}
                    </td>
                  ))}
                </tr>
              </tfoot>
            </table>
          </div>
        )}

        {canEdit && spendRows.length > 0 && (
          <p className="mt-2 flex items-center gap-1.5 text-[11px] text-slate-400">
            <Link2 size={11} /> Each box saves on its own when you click away.
            {spendMut.isPending && <span className="text-brand-600">Saving…</span>}
          </p>
        )}
      </div>
    </div>
  );
}
