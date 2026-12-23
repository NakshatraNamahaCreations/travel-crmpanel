import Pagination from '../../components/ui/Pagination.jsx';
import { Fragment, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient, keepPreviousData } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { format, formatDistanceToNow } from 'date-fns';
import {
  AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Copy, Eye, EyeOff, FlaskConical, Info,
  Loader2, MoreVertical, Pause, Play, RefreshCw, Save, Search, Send, Trash2, XCircle,
} from 'lucide-react';
import { integrationsApi, integrationLookups } from '../../api/integrations.js';
import IntegrationLogo from '../../components/leads/IntegrationLogo.jsx';
import LeadQualityToggle from '../../components/leads/LeadQualityToggle.jsx';
import { api } from '../../api/client.js';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';
import { PageBar } from './NewIntegrationPage.jsx';

const errText = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';
const ago = (d) => (d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : '—');
const fmt = (d, f = 'dd MMM yyyy, hh:mm a') => (d ? format(new Date(d), f) : '—');

const copy = (text, what = 'Copied') => {
  if (!text) return;
  navigator.clipboard.writeText(text).then(
    () => toast.success(what),
    () => toast.error('Copy failed — your browser blocked clipboard access')
  );
};

/* ── Small building blocks ───────────────────────────────────────────────── */

function CopyField({ label, value, secret = false, hint }) {
  const [show, setShow] = useState(!secret);
  return (
    <div>
      {label && <p className="label">{label}</p>}
      <div className="flex gap-2">
        <input
          readOnly
          className="input font-mono text-[12px]"
          value={show ? value || '' : '•'.repeat(Math.min(32, (value || '').length || 12))}
          onFocus={(e) => show && e.target.select()}
        />
        {secret && (
          <button type="button" className="btn-secondary px-2.5" onClick={() => setShow((s) => !s)} aria-label={show ? 'Hide' : 'Show'}>
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={() => copy(value, `${label || 'Value'} copied`)}>
          <Copy className="h-4 w-4" /> Copy
        </button>
      </div>
      {hint && <p className="mt-1 text-[12px] text-slate-500">{hint}</p>}
    </div>
  );
}

function Step({ n, title, done, children }) {
  return (
    <li className="flex gap-3">
      <span className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-full text-[12px] font-bold text-white', done ? 'bg-emerald-600' : 'bg-brand-600')}>
        {done ? <CheckCircle2 className="h-4 w-4" /> : n}
      </span>
      <div className="min-w-0 flex-1 pb-1">
        <p className="text-[13px] font-semibold text-slate-900">{title}</p>
        <div className="mt-1.5 space-y-3 text-[13px] text-slate-600">{children}</div>
      </div>
    </li>
  );
}

function Toggle({ checked, onChange, disabled }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className={cn('relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-emerald-500' : 'bg-slate-300')}
    >
      <span className={cn('absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all', checked ? 'left-[18px]' : 'left-0.5')} />
    </button>
  );
}

const Chip = ({ className, children }) => (
  <span className={cn('inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[12px] font-medium', className)}>{children}</span>
);

/* ── Leads tab ───────────────────────────────────────────────────────────── */

const STATUS_LABEL = {
  new_query: 'New', in_progress: 'In progress', converted: 'Converted', in_conversation: 'In conversation', on_trip: 'On trip', past: 'Past', canceled: 'Cancelled', dropped: 'Dropped',
};
const PLATFORM_STYLE = {
  Instagram: 'bg-pink-50 text-pink-700 border-pink-200',
  Facebook: 'bg-blue-50 text-blue-700 border-blue-200',
  google: 'bg-sky-50 text-sky-700 border-sky-200',
};

function LeadsTab({ it, canEdit }) {
  const confirm = useConfirm();
  const qcl = useQueryClient();
  // Later copies of one person nobody has worked on (see removeDuplicateLeads on the server).
  const dupMut = useMutation({
    mutationFn: (dryRun) => api.post(`/integrations/${it._id}/remove-duplicates`, { dryRun }).then((r) => r.data.data),
    onError: (e) => toast.error(errText(e)),
  });
  const removeDuplicates = async () => {
    const d = await dupMut.mutateAsync(true);
    if (!d.removable) {
      toast.success(d.duplicates ? `${d.duplicates} repeat lead(s) found, but they have been worked on, so they were kept.` : 'No duplicate leads.');
      return;
    }
    const sample = d.list.slice(0, 6).map((x) => `#${x.queryNumber} ${x.name || ''} (copy of #${x.keptNumber})`).join('\n');
    if (!(await confirm({
      title: `Remove ${d.removable} duplicate lead${d.removable === 1 ? '' : 's'}?`,
      message: `The first trip of each person is kept. Only untouched copies are removed (still New Query, no quotation, comment or quality mark).\n\n${sample}${d.list.length > 6 ? `\n…and ${d.list.length - 6} more` : ''}`,
      confirmLabel: 'Remove duplicates',
    }))) return;
    const r = await dupMut.mutateAsync(false);
    toast.success(`${r.removed} duplicate lead${r.removed === 1 ? '' : 's'} removed`);
    qcl.invalidateQueries({ queryKey: ['integration-leads', it._id] });
    qcl.invalidateQueries({ queryKey: ['integration', it._id] });
  };
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [open, setOpen] = useState(null);
  const [quality, setQuality] = useState('');
  useEffect(() => {
    const t = setTimeout(() => { setTerm(search.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [search]);

  const q = useQuery({
    queryKey: ['integration-leads', it._id, page, term, quality],
    queryFn: () => integrationsApi.leads(it._id, { page, limit: 20, search: term || undefined, quality: quality || undefined }),
    placeholderData: keepPreviousData,
    refetchInterval: 3000, // new leads show up within seconds (only while the tab is open)
  });
  const rows = q.data?.data || [];
  const meta = q.data?.meta || {};
  const qc = meta.qualityCounts || {};
  const qTotal = Object.values(qc).reduce((a, b) => a + b, 0);
  const QUALITY_TABS = [
    ['', 'All', qTotal],
    ['none', 'Not marked', qc.none || 0],
    ['qualified', 'Qualified', qc.qualified || 0],
    ['not_qualified', 'Not Qualified', qc.not_qualified || 0],
    ['not_answered', 'Not Answered', qc.not_answered || 0],
  ];

  const sourceLabel = (r) => {
    if (it.type === 'google_ads') return 'Google Ads';
    if (it.type === 'google_sheet') return 'Google Sheet';
    if (it.type === 'meta') return r.platform || 'Facebook';
    return r.platform && r.platform !== 'api' ? r.platform : r.source || 'API';
  };

  return (
    <div className="card card-flush overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div>
          <p className="text-h4 text-slate-900">Leads</p>
          <p className="text-[12px] text-slate-500">
            Every enquiry this integration brought in. Each one is a trip in the CRM, with its source recorded.
          </p>
        </div>
        <div className="flex w-full max-w-md items-center gap-2">
          {canEdit && (
            <button type="button" className="btn-secondary whitespace-nowrap" disabled={dupMut.isPending} onClick={() => removeDuplicates().catch(() => {})}>
              {dupMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />} Remove duplicates
            </button>
          )}
          <label className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input className="input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, phone, email…" />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-2 border-b border-slate-100 bg-slate-50/60 sm:grid-cols-4">
        {[
          ['Total leads', it.stats?.leads || 0],
          ['Merged (repeat guests)', it.stats?.duplicates || 0],
          ['Errors', it.stats?.errors || 0],
          ['Last lead', it.stats?.lastLeadAt ? ago(it.stats.lastLeadAt) : '—'],
        ].map(([l, v]) => (
          <div key={l} className="border-r border-slate-100 px-5 py-3 last:border-r-0">
            <p className="text-[12px] text-slate-500">{l}</p>
            <p className="text-h3 text-slate-900">{v}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 border-b border-slate-100 px-5 py-2.5">
        {QUALITY_TABS.map(([k, label, n]) => (
          <button
            key={k || 'all'}
            type="button"
            onClick={() => { setQuality(k); setPage(1); }}
            className={cn('rounded-full border px-3 py-1 text-[12.5px] font-medium', quality === k ? 'border-brand-600 bg-brand-600 text-white' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300')}
          >
            {label} <span className={quality === k ? 'text-white/80' : 'text-slate-400'}>{n}</span>
          </button>
        ))}
      </div>

      {q.isLoading ? (
        <p className="px-5 py-10 text-center text-[13px] text-slate-500">Loading leads…</p>
      ) : !rows.length ? (
        <p className="px-5 py-12 text-center text-[13px] text-slate-500">
          {term || quality ? 'No leads match.' : 'No leads yet. Finish the Setup tab — new leads appear here automatically.'}
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-[13px]">
            <thead className="bg-slate-50 text-left text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="w-8 px-3 py-2.5" />
                <th className="px-3 py-2.5">Received</th>
                <th className="px-3 py-2.5">Guest</th>
                <th className="px-3 py-2.5">Source</th>
                <th className="px-3 py-2.5">Campaign / Ad</th>
                <th className="px-3 py-2.5">Trip</th>
                <th className="px-3 py-2.5">Assigned to</th>
                <th className="px-3 py-2.5">Status</th>
                <th className="px-3 py-2.5">Lead quality</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => {
                const isOpen = open === r._id;
                const phone = r.guest?.phones?.[0];
                return (
                  <Fragment key={r._id}>
                    <tr className="cursor-pointer align-top hover:bg-slate-50" onClick={() => setOpen(isOpen ? null : r._id)}>
                      <td className="px-3 py-3 text-slate-400">{isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}</td>
                      <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                        {fmt(r.createdAt, 'dd MMM, hh:mm a')}
                        <span className="block text-[11.5px] text-slate-400">{ago(r.createdAt)}</span>
                      </td>
                      <td className="px-3 py-3">
                        <span className="block font-semibold text-slate-900">{r.guest?.name || '—'}</span>
                        {phone && <span className="block text-slate-600">+{phone.countryCode} {phone.number}</span>}
                        {r.guest?.email && <span className="block text-[12px] text-slate-500">{r.guest.email}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <Chip className={PLATFORM_STYLE[sourceLabel(r)] || PLATFORM_STYLE[it.type === 'google_ads' ? 'google' : ''] || 'border-slate-200 bg-slate-50 text-slate-700'}>
                          {sourceLabel(r)}
                        </Chip>
                        {r.pageName && <span className="mt-1 block text-[12px] text-slate-500">Page: {r.pageName}</span>}
                        {r.formName && <span className="block text-[12px] text-slate-500">Form: {r.formName}</span>}
                      </td>
                      <td className="max-w-[220px] px-3 py-3 text-slate-600">
                        <span className="block truncate">{r.campaign || r.campaignId || '—'}</span>
                        {r.adName && <span className="block truncate text-[12px] text-slate-500">Ad: {r.adName}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <Link to={`/trips/${r._id}`} onClick={(e) => e.stopPropagation()} className="font-semibold text-brand-700 hover:underline">
                          #{r.queryNumber}
                        </Link>
                        <span className="block text-[12px] text-slate-500">
                          {r.destinations?.join(', ') || 'No destination'} · {r.adults}A{r.children ? ` ${r.children}C` : ''}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-slate-700">{r.owner?.name || <span className="text-slate-400">Unassigned</span>}</td>
                      <td className="px-3 py-3"><span className="pill-neutral">{STATUS_LABEL[r.status] || r.status}</span></td>
                      <td className="px-3 py-3"><LeadQualityToggle queryId={r._id} value={r.leadQuality} invalidate={[['integration-leads', it._id]]} /></td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-slate-50/70">
                        <td />
                        <td colSpan={8} className="px-3 pb-4 pt-1">
                          <div className="grid gap-4 md:grid-cols-2">
                            <div>
                              <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Form answers</p>
                              {r.answers?.length ? (
                                <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                                  {r.answers.map((a, i) => (
                                    <div key={i} className="grid grid-cols-[40%_60%] gap-2 px-3 py-1.5">
                                      <dt className="text-slate-500">{a.label}</dt>
                                      <dd className="break-words text-slate-900">{a.value}</dd>
                                    </div>
                                  ))}
                                </dl>
                              ) : <p className="text-slate-500">No answers recorded.</p>}
                            </div>
                            <div>
                              <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-wide text-slate-500">Lead details</p>
                              <dl className="divide-y divide-slate-200 rounded-lg border border-slate-200 bg-white">
                                {[
                                  ['Source', sourceLabel(r)],
                                  ['Trip source', r.source],
                                  ['Page', r.pageName],
                                  ['Form', r.formName],
                                  ['Campaign', r.campaign],
                                  ['Campaign ID', r.campaignId],
                                  ['Ad', r.adName],
                                  ['Platform lead ID', r.externalId],
                                  ['Travel date', r.startDate ? fmt(r.startDate, 'dd MMM yyyy') : null],
                                  ['Nights', r.nights],
                                  ['Received', fmt(r.createdAt)],
                                ].filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => (
                                  <div key={k} className="grid grid-cols-[40%_60%] gap-2 px-3 py-1.5">
                                    <dt className="text-slate-500">{k}</dt>
                                    <dd className="break-words text-slate-900">{v}</dd>
                                  </div>
                                ))}
                              </dl>
                              <Link to={`/trips/${r._id}`} className="btn-secondary mt-3">Open trip #{r.queryNumber}</Link>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {meta.totalPages > 1 && (
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[13px] text-slate-600">
          <span>Page {meta.page} of {meta.totalPages} · {meta.total} leads</span>
          <div className="[&>div]:mt-0"><Pagination page={meta.page} totalPages={meta.totalPages} onChange={setPage} /></div>
        </div>
      )}
    </div>
  );
}

function Help({ items }) {
  return (
    <li>
      <details className="rounded-lg border border-slate-200 px-3 py-2 text-[13px]">
        <summary className="cursor-pointer font-semibold text-slate-700">Something not working? Common problems</summary>
        <dl className="mt-2 divide-y divide-slate-100">
          {items.map(([q, a]) => (
            <div key={q} className="py-2">
              <dt className="font-medium text-slate-900">{q}</dt>
              <dd className="mt-0.5 text-slate-600">{a}</dd>
            </div>
          ))}
        </dl>
      </details>
    </li>
  );
}

/* ── Setup tab, per type ─────────────────────────────────────────────────── */

function GoogleSetup({ it }) {
  const gotTest = (it.events || []).some((e) => e.kind === 'test');
  return (
    <ol className="space-y-5">
      <Step n={1} title="Open the lead form in Google Ads">
        <p>Google Ads › your campaign › <b>Assets</b> › <b>Lead forms</b> › edit the form (or create one) › scroll to <b>Lead delivery</b> › <b>Webhook integration</b>.</p>
      </Step>
      <Step n={2} title="Paste the Webhook URL">
        <CopyField label="Webhook URL" value={it.webhookUrl} />
      </Step>
      <Step n={3} title="Paste the Key">
        <CopyField label="Key" value={it.googleKey} secret hint="Google sends this back with every lead; leads with any other key are rejected." />
      </Step>
      <Step n={4} title="Send test data" done={gotTest}>
        <p>Click <b>Send test data</b> in Google Ads. A “test lead received” entry appears in the <b>Activity</b> tab within a few seconds. Test leads are not turned into trips.</p>
        <p>Save the form. From then on every lead appears in the <b>Leads</b> tab and as a new trip with source <b>Google Ads</b>, including custom questions (destination, travel date, travellers…).</p>
      </Step>
      <li className="rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-[13px] text-slate-700">
        <b>Good to know:</b> repeat steps 1–4 for every lead form (the same URL and Key work for all). Google only sends new leads —
        download older ones from Google Ads as CSV. While this integration is paused, incoming leads are ignored.
      </li>
      <Help items={[
        ['"Send test data" fails in Google Ads', 'Copy the Webhook URL and Key again from above and check there are no extra spaces.'],
        ['Test works but real leads don’t come', 'Make sure this integration is not Paused, and that you clicked Save on the lead form in Google Ads.'],
        ['Leads come from one form but not another', 'The other form has no webhook yet — repeat steps 1–4 for it.'],
      ]} />
    </ol>
  );
}

function SheetSetup({ it, canEdit }) {
  const qc = useQueryClient();
  const s = it.sheet || {};
  const [url, setUrl] = useState(s.url || '');
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['integration', it._id] });
    qc.invalidateQueries({ queryKey: ['integration-leads', it._id] });
  };
  const syncMut = useMutation({
    mutationFn: () => integrationsApi.sheetSync(it._id),
    onSuccess: (r) => {
      toast.success(r.created || r.merged
        ? `${r.created} new lead${r.created === 1 ? '' : 's'}${r.merged ? `, ${r.merged} merged into existing trips` : ''}`
        : 'No new rows in the sheet');
      if (r.failed) toast.error(`${r.failed} row(s) skipped: ${r.errors?.[0] || 'no phone or email'}`, { duration: 7000 });
      refresh();
    },
    onError: (e) => { toast.error(errText(e), { duration: 8000 }); refresh(); },
  });
  const linkMut = useMutation({
    mutationFn: () => integrationsApi.update(it._id, { sheet: { url: url.trim() } }),
    onSuccess: () => { toast.success('Sheet link updated'); refresh(); },
    onError: (e) => toast.error(errText(e), { duration: 8000 }),
  });

  return (
    <ol className="space-y-5">
      {s.lastError ? (
        <li className="flex gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-[13px] text-red-800">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <div><p className="font-semibold">The sheet could not be read</p><p className="mt-0.5">{s.lastError}</p></div>
        </li>
      ) : (
        <li className="flex gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {it.isActive ? 'Live: the sheet is read every 10 seconds; each new row becomes a lead.' : 'Paused: the sheet is not being read.'}
            {s.lastSyncAt && <> Last read <b>{ago(s.lastSyncAt)}</b>, {s.lastRowCount ?? 0} rows.</>}
            {s.lastChange && (
              <span className="mt-1 block">
                New rows found <b>{ago(s.lastChange.at)}</b>: {s.lastChange.created || 0} new lead{s.lastChange.created === 1 ? '' : 's'}
                {s.lastChange.merged ? <>, <b>{s.lastChange.merged} added to an existing lead</b> (same phone or email as a lead from the last 30 days, so no new lead was made)</> : null}
                {s.lastChange.failed ? <>, <b className="text-red-700">{s.lastChange.failed} skipped</b> ({s.lastChange.error || 'no phone or email'})</> : null}.
              </span>
            )}
          </p>
        </li>
      )}

      <Step n={1} title="Sheet link">
        <div className="flex flex-wrap gap-2">
          <input className="input min-w-[260px] flex-1 text-[13px]" value={url} onChange={(e) => setUrl(e.target.value)} disabled={!canEdit} placeholder="https://docs.google.com/spreadsheets/d/…" />
          {canEdit && url.trim() !== (s.url || '') && (
            <button type="button" className="btn-secondary" disabled={linkMut.isPending || !url.trim()} onClick={() => linkMut.mutate()}>
              {linkMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save link
            </button>
          )}
          {s.url && <a href={s.url} target="_blank" rel="noreferrer" className="btn-secondary">Open sheet</a>}
        </div>
        <p>The sheet must be shared as <b>Anyone with the link › Viewer</b> (Share › General access).</p>
      </Step>

      <Step n={2} title="Columns">
        {(s.headers || []).length ? (
          <div className="flex flex-wrap gap-1.5">
            {s.headers.map((h) => <span key={h} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[12px] text-slate-700">{h}</span>)}
          </div>
        ) : <p>Not read yet.</p>}
        <p>
          Recognised automatically: <b>Name</b>, <b>Phone / Mobile / WhatsApp</b>, <b>Email</b>, <b>Destination</b>, <b>Travel date</b>,
          <b> Nights</b>, <b>Adults</b>, <b>Children</b>, <b>City</b>, <b>Message / Notes</b>. Every other column is kept on the lead as a note.
          Each row needs a phone number or an email.
        </p>
      </Step>

      <Step n={3} title="Read now">
        <p>New rows come in by themselves within 5 minutes. To bring them in straight away:</p>
        {canEdit && (
          <button type="button" className="btn-primary mt-2" disabled={syncMut.isPending || !it.isActive} onClick={() => syncMut.mutate()}>
            {syncMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Read sheet now
          </button>
        )}
      </Step>

      <Help items={[
        ['"Google did not share the file"', 'In the sheet click Share › General access › Anyone with the link › Viewer. Then click Read sheet now.'],
        ['A row did not come in', 'The row needs a phone number or an email. Fix it in the sheet; it is picked up on the next read.'],
        ['The same person is in two rows', 'Like every other source, a repeat enquiry within 30 days is merged into the existing trip instead of making a new one.'],
        ['I edited a row that already came in', 'Changing the name, phone or email makes it count as a new row. Other columns can be changed freely.'],
      ]} />
    </ol>
  );
}

function MetaSetup({ it, canEdit }) {
  const qc = useQueryClient();
  const m = it.meta || {};
  const [editCreds, setEditCreds] = useState(!m.appId || !m.hasAppSecret);
  const [creds, setCreds] = useState({ appId: m.appId || '', appSecret: '', loginConfigId: m.loginConfigId || '' });
  const refresh = () => qc.invalidateQueries({ queryKey: ['integration', it._id] });

  const saveMut = useMutation({
    mutationFn: () => integrationsApi.update(it._id, { meta: creds }),
    onSuccess: () => { toast.success('App details saved'); setEditCreds(false); setCreds((c) => ({ ...c, appSecret: '' })); refresh(); },
    onError: (e) => toast.error(errText(e)),
  });
  const connectMut = useMutation({
    mutationFn: () => integrationsApi.metaConnectUrl(it._id),
    onSuccess: (r) => { window.location.href = r.url; },
    onError: (e) => toast.error(errText(e)),
  });
  const refreshMut = useMutation({
    mutationFn: () => integrationsApi.metaRefresh(it._id),
    onSuccess: (r) => { toast.success(`${r.pages} page(s), ${r.subscribed} subscribed${r.webhookOk ? ', webhook registered' : ''}`); refresh(); },
    onError: (e) => toast.error(errText(e)),
  });
  const pageMut = useMutation({
    mutationFn: ({ pageId, enabled }) => integrationsApi.metaTogglePage(it._id, pageId, enabled),
    onSuccess: refresh,
    onError: (e) => toast.error(errText(e)),
  });
  const syncMut = useMutation({
    mutationFn: (days) => integrationsApi.metaSync(it._id, days),
    onSuccess: (r) => {
      toast.success(`Fetched ${r.fetched} lead(s) from ${r.forms} form(s): ${r.created} new, ${r.merged} merged, ${r.skipped} already imported${r.failed ? `, ${r.failed} failed` : ''}`);
      if (r.errors?.length) toast.error(r.errors[0]);
      refresh();
      qc.invalidateQueries({ queryKey: ['integration-leads', it._id] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  const [capi, setCapi] = useState({ datasetId: m.datasetId || '', capiToken: '' });
  const capiMut = useMutation({
    mutationFn: (body) => integrationsApi.update(it._id, { meta: body }),
    onSuccess: (data) => {
      const b = data?.capiBackfill;
      if (b && !b.error && (b.sent || b.failed)) {
        toast.success(`Connected to Meta. ${b.sent} lead mark${b.sent === 1 ? '' : 's'} from this week sent${b.failed ? `, ${b.failed} could not be sent (see the lead)` : ''}.`);
      } else {
        toast.success(data?.meta?.datasetId && data?.meta?.hasCapiToken ? 'Connected to Meta — new lead marks will be sent' : 'Saved');
      }
      setCapi((c) => ({ ...c, capiToken: '' }));
      refresh();
    },
    onError: (e) => toast.error(errText(e)),
  });

  const credsDone = !!m.appId && m.hasAppSecret;
  const enabledPages = (m.pages || []).filter((p) => p.enabled);

  return (
    <ol className="space-y-6">
      <Step n={1} title="Meta App details" done={credsDone && !editCreds}>
        {!editCreds ? (
          <div className="flex flex-wrap items-center gap-3">
            <Chip className="border-slate-200 bg-slate-50 text-slate-700">App ID: {m.appId}</Chip>
            <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">App Secret saved</Chip>
            {canEdit && <button type="button" className="btn-ghost" onClick={() => setEditCreds(true)}>Change</button>}
          </div>
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="label">App ID</label>
              <input className="input" value={creds.appId} onChange={(e) => setCreds({ ...creds, appId: e.target.value.trim() })} placeholder="e.g. 1311141115111151" />
            </div>
            <div>
              <label className="label">App secret</label>
              <input className="input font-mono" type="password" autoComplete="off" value={creds.appSecret} onChange={(e) => setCreds({ ...creds, appSecret: e.target.value.trim() })} placeholder={m.hasAppSecret ? 'Saved — paste a new one to replace' : 'From App settings › Basic'} />
            </div>
            <div className="md:col-span-2 flex gap-2">
              <button type="button" className="btn-primary" disabled={!canEdit || saveMut.isPending || !creds.appId} onClick={() => saveMut.mutate()}>
                {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
              </button>
              {credsDone && <button type="button" className="btn-ghost" onClick={() => setEditCreds(false)}>Cancel</button>}
            </div>
          </div>
        )}
      </Step>

      <Step n={2} title="Allow the CRM to sign in to your app">
        <p>
          In your Meta app click <b>Add product</b> › <b>Facebook Login for Business</b> (or <b>Facebook Login</b>) › <b>Settings</b>.
          Turn ON <b>Client OAuth login</b>, <b>Web OAuth login</b> and <b>Enforce HTTPS</b>, paste this URL into
          <b> Valid OAuth Redirect URIs</b>, then click <b>Save changes</b>.
        </p>
        <CopyField label="Valid OAuth Redirect URI" value={m.redirectUri} />
        <details className="rounded-lg border border-slate-200 px-3 py-2">
          <summary className="cursor-pointer text-[12px] font-semibold text-slate-700">Advanced: Login configuration ID (only if Facebook shows "Invalid scopes")</summary>
          <p className="mt-2">
            In the app go to <b>Facebook Login for Business › Configurations › Create configuration</b>. Choose variation <b>General</b>,
            token type <b>User</b>, and tick: <code>leads_retrieval</code>, <code>pages_show_list</code>, <code>pages_manage_metadata</code>,{' '}
            <code>pages_read_engagement</code>, <code>pages_manage_ads</code>, <code>ads_management</code>, <code>business_management</code>.
            Copy its <b>Configuration ID</b>, paste it below, save, and connect again.
          </p>
          <div className="mt-2 flex gap-2">
            <input className="input" value={creds.loginConfigId} onChange={(e) => setCreds({ ...creds, loginConfigId: e.target.value.trim() })} placeholder="Facebook Login for Business › Configurations › ID" disabled={!canEdit} />
            <button type="button" className="btn-secondary" disabled={!canEdit || saveMut.isPending} onClick={() => saveMut.mutate()}>Save</button>
          </div>
        </details>
      </Step>

      <Step n={3} title="Connect with Facebook" done={m.connected}>
        <p>Sign in with the Facebook account that manages your Page(s) and allow every permission it asks for. We then subscribe your Pages and register the webhook for you — nothing to paste.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn bg-[#1877F2] text-white hover:bg-[#166fe5]"
            disabled={!canEdit || !credsDone || connectMut.isPending}
            onClick={() => connectMut.mutate()}
          >
            {connectMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <span className="grid h-4 w-4 place-items-center rounded-full bg-white text-[11px] font-bold text-[#1877F2]">f</span>}
            {m.connected ? 'Reconnect with Facebook' : 'Connect with Facebook'}
          </button>
          {m.connected && (
            <span className="text-[12px] text-slate-600">
              Connected as <b>{m.connectedAs || 'Facebook user'}</b> {ago(m.connectedAt)}
            </span>
          )}
        </div>
        {!credsDone && <p className="text-amber-700">Save the App ID and App Secret first.</p>}
      </Step>

      <Step n={4} title="Choose the Pages to capture leads from" done={m.connected && enabledPages.some((p) => p.subscribed) && m.webhookOk}>
        {!m.pages?.length ? (
          <p className="text-slate-500">Your Pages appear here after you connect with Facebook.</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {m.pages.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                  <Toggle checked={p.enabled} disabled={!canEdit || pageMut.isPending} onChange={(enabled) => pageMut.mutate({ pageId: p.id, enabled })} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900">{p.name}</p>
                    {p.error ? <p className="text-[12px] text-red-600">{p.error}</p> : <p className="text-[11.5px] text-slate-400">Page ID {p.id}</p>}
                  </div>
                  {p.enabled && (p.subscribed
                    ? <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Receiving leads</Chip>
                    : <Chip className="border-red-200 bg-red-50 text-red-700"><XCircle className="h-3.5 w-3.5" /> Not subscribed</Chip>)}
                  {!p.enabled && <Chip className="border-slate-200 bg-slate-50 text-slate-500">Off</Chip>}
                </li>
              ))}
            </ul>
            <div className={cn('flex items-start gap-2 rounded-lg border px-3 py-2', m.webhookOk ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-900')}>
              {m.webhookOk ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />}
              <p>{m.webhookOk ? 'Webhook registered on your Meta app — new leads arrive within seconds.' : `Webhook not registered: ${m.webhookError || 'unknown error'}. Leads can still be imported with the button below; or set it up manually.`}</p>
            </div>
            {canEdit && (
              <button type="button" className="btn-secondary" disabled={refreshMut.isPending} onClick={() => refreshMut.mutate()}>
                {refreshMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Refresh pages &amp; webhook
              </button>
            )}
          </>
        )}
        <details className="rounded-lg border border-slate-200 px-3 py-2">
          <summary className="cursor-pointer text-[12px] font-semibold text-slate-700">Manual webhook setup (only if automatic registration fails)</summary>
          <div className="mt-3 space-y-3">
            <p>In the app › <b>Webhooks</b> › <b>Page</b> › <b>Subscribe to this object</b>, paste these two values and subscribe to the <b>leadgen</b> field.</p>
            <CopyField label="Callback URL" value={it.webhookUrl} />
            <CopyField label="Verify token" value={m.verifyToken} secret />
          </div>
        </details>
      </Step>

      <Step n={5} title="Test, or import leads you already have">
        <div className="flex items-start gap-2 rounded-lg border border-brand-100 bg-brand-50/60 px-3 py-2 text-slate-700">
          <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <p>
            <b>Fully automatic:</b> every lead from any Lead Ad (Instant Form) campaign on the Pages switched on above arrives as a
            new trip within seconds through the webhook. As a safety net the CRM also checks each Page for new leads every
            30 seconds, so nothing is missed. Each lead records its source (Facebook or Instagram), Page, form, campaign and ad.
          </p>
        </div>
        <p>
          Use Meta’s <a className="text-brand-700 underline" href="https://developers.facebook.com/tools/lead-ads-testing" target="_blank" rel="noreferrer">Lead Ads Testing Tool</a> to
          submit a test lead — it appears in the <b>Leads</b> tab within seconds. You can also pull leads Meta already holds
          {m.lastSyncAt ? ` (last import ${ago(m.lastSyncAt)})` : ''}.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-secondary" disabled={!enabledPages.length || syncMut.isPending || !canEdit} onClick={() => syncMut.mutate(undefined)}>
            {syncMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />} Import new leads
          </button>
          <button type="button" className="btn-ghost" disabled={!enabledPages.length || syncMut.isPending || !canEdit} onClick={() => syncMut.mutate(30)}>
            Re-import last 30 days
          </button>
        </div>
      </Step>

      <Step n={6} title="Send lead quality back to Meta (optional)" done={!!m.datasetId && m.hasCapiToken}>
        <p>
          When your team marks a lead <b>Qualified</b>, <b>Not Qualified</b> or <b>Not Answered</b> in the Leads tab, the CRM can tell Meta,
          so your ads learn which people are worth reaching (Meta calls this <i>Conversions API for CRM</i>).
        </p>
        <ol className="list-decimal space-y-1 pl-5">
          <li>Open <a className="text-brand-700 underline" href="https://business.facebook.com/events_manager2" target="_blank" rel="noreferrer">Events Manager</a> › <b>Connect data sources</b> › <b>CRM</b>, pick or create a dataset for your Page's lead forms.</li>
          <li>Copy the <b>Dataset ID</b> (a number) and, under <b>Settings › Conversions API</b>, click <b>Generate access token</b>.</li>
          <li>Paste both below and save. The CRM checks them with Meta and, once connected, also sends the marks your team made this week. Leads that came through a Google Sheet from Meta's lead export are sent too. In Events Manager map the stages <b>Qualified</b>, <b>Not Qualified</b> and <b>Not Answered</b>, with Qualified as the quality you want more of.</li>
        </ol>
        <div className="grid gap-3 md:grid-cols-2">
          <div>
            <label className="label">Dataset ID</label>
            <input className="input" value={capi.datasetId} onChange={(e) => setCapi({ ...capi, datasetId: e.target.value.trim() })} placeholder="e.g. 1234567890123456" disabled={!canEdit} />
          </div>
          <div>
            <label className="label">Conversions API access token</label>
            <input className="input font-mono" type="password" autoComplete="off" value={capi.capiToken} onChange={(e) => setCapi({ ...capi, capiToken: e.target.value.trim() })} placeholder={m.hasCapiToken ? 'Saved — paste a new one to replace' : 'From Events Manager › Settings'} disabled={!canEdit} />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" disabled={!canEdit || capiMut.isPending} onClick={() => capiMut.mutate(capi)}>
            {capiMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save
          </button>
          {m.hasCapiToken && canEdit && (
            <button type="button" className="btn-ghost" disabled={capiMut.isPending} onClick={() => capiMut.mutate({ datasetId: '', clearCapiToken: true })}>Stop sending</button>
          )}
          {m.datasetId && m.hasCapiToken && <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700"><CheckCircle2 className="h-3.5 w-3.5" /> Lead quality is sent to Meta</Chip>}
        </div>
        <p className="text-[12px] text-slate-500">Without this the marks still work inside the CRM (filters, reports); they are just not sent to Meta.</p>
      </Step>

      <Help items={[
        ['"Can’t load URL" or "domain not included" when connecting', 'In App settings › Basic check App Domains and the Website Site URL, and in Facebook Login settings the Redirect URI (step 2). Copy them exactly.'],
        ['"Invalid scopes" when connecting', 'Create a Login configuration — see "Advanced" in step 2.'],
        ['Page connected but no leads arrive', 'In business.facebook.com › Settings › Integrations › Leads access, give your app access to the Page. Then click "Refresh pages & webhook".'],
        ['A Page is missing from the list', 'Click "Reconnect with Facebook" and tick that Page on the Facebook screen. You must be an admin of the Page.'],
        ['Leads stopped after some time', 'The Facebook login expired (password changed or app removed). Click "Reconnect with Facebook".'],
      ]} />
    </ol>
  );
}

/* ── Settings & Activity tabs ────────────────────────────────────────────── */

function SettingsTab({ it, canEdit }) {
  const qc = useQueryClient();
  const [form, setForm] = useState(null);
  useEffect(() => {
    setForm({
      name: it.name,
      description: it.description || '',
      destination: it.defaults?.destination || '',
      owner: it.defaults?.owner || '',
      nights: it.defaults?.nights ?? '',
    });
  }, [it._id, it.name, it.description, it.defaults?.destination, it.defaults?.owner, it.defaults?.nights]);

  const destQ = useQuery({ queryKey: ['integration-destinations'], queryFn: integrationLookups.destinations, staleTime: 300000 });
  const usersQ = useQuery({ queryKey: ['integration-users'], queryFn: integrationLookups.users, staleTime: 300000 });

  const saveMut = useMutation({
    mutationFn: () => integrationsApi.update(it._id, {
      name: form.name,
      description: form.description,
      defaults: { destination: form.destination || null, owner: form.owner || null, nights: form.nights },
    }),
    onSuccess: () => {
      toast.success('Settings saved');
      qc.invalidateQueries({ queryKey: ['integration', it._id] });
      qc.invalidateQueries({ queryKey: ['integrations'] });
    },
    onError: (e) => toast.error(errText(e)),
  });

  if (!form) return null;
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const users = (usersQ.data || []).filter((u) => u.isActive !== false && u.role !== 'owner');

  return (
    <div className="card max-w-3xl">
      <p className="text-h4 text-slate-900">Integration details &amp; lead settings</p>
      <p className="mb-5 text-[12px] text-slate-500">Lead settings apply to every trip this integration creates.</p>
      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="label">Name</label>
          <input className="input" value={form.name} onChange={(e) => set({ name: e.target.value })} disabled={!canEdit} />
        </div>
        <div>
          <label className="label">Description</label>
          <input className="input" value={form.description} onChange={(e) => set({ description: e.target.value })} disabled={!canEdit} />
        </div>
        <div>
          <label className="label">Default destination <span className="label-optional">(when the lead doesn’t name one)</span></label>
          <select className="input" value={form.destination} onChange={(e) => set({ destination: e.target.value })} disabled={!canEdit}>
            <option value="">— None —</option>
            {(destQ.data || []).map((d) => <option key={d._id} value={d._id}>{d.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Assign leads to</label>
          <select className="input" value={form.owner} onChange={(e) => set({ owner: e.target.value })} disabled={!canEdit}>
            <option value="">Auto-assignment rules</option>
            {users.map((u) => <option key={u._id} value={u._id}>{u.name} ({u.role})</option>)}
          </select>
        </div>
        <div>
          <label className="label">Default nights <span className="label-optional">(optional)</span></label>
          <input type="number" min="0" max="60" className="input" value={form.nights} onChange={(e) => set({ nights: e.target.value })} disabled={!canEdit} />
        </div>
      </div>
      {canEdit && (
        <button type="button" className="btn-primary mt-5" disabled={saveMut.isPending || !form.name.trim()} onClick={() => saveMut.mutate()}>
          {saveMut.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />} Save settings
        </button>
      )}
    </div>
  );
}

const EVENT_STYLE = {
  lead: { Icon: CheckCircle2, cls: 'text-emerald-600' },
  duplicate: { Icon: Info, cls: 'text-sky-600' },
  test: { Icon: FlaskConical, cls: 'text-violet-600' },
  error: { Icon: XCircle, cls: 'text-red-600' },
};

function ActivityTab({ it }) {
  const events = it.events || [];
  return (
    <div className="card max-w-3xl">
      <p className="mb-3 text-h4 text-slate-900">Activity</p>
      {!events.length ? (
        <p className="py-6 text-center text-[13px] text-slate-500">Nothing received yet. Finish the setup and send a test lead.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {events.map((ev, i) => {
            const { Icon, cls } = EVENT_STYLE[ev.kind] || EVENT_STYLE.lead;
            return (
              <li key={i} className="flex items-start gap-2.5 py-2.5 text-[13px]">
                <Icon className={cn('mt-0.5 h-4 w-4 shrink-0', cls)} />
                <div className="min-w-0 flex-1">
                  <p className="text-slate-800">
                    {ev.message}
                    {ev.query && (
                      <Link to={`/trips/${ev.query}`} className="ml-1.5 font-semibold text-brand-700 hover:underline">Trip #{ev.queryNumber || ''}</Link>
                    )}
                  </p>
                  <p className="text-[11.5px] text-slate-400">{fmt(ev.at)} · {ago(ev.at)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ── Page ────────────────────────────────────────────────────────────────── */

function ActionsMenu({ it, onToggle, onRotate, onDelete }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const item = 'flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-slate-50';
  return (
    <div className="relative" ref={ref}>
      <button type="button" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" onClick={() => setOpen((o) => !o)} aria-label="More actions">
        <MoreVertical className="h-5 w-5" />
      </button>
      {open && (
        <div className="absolute right-0 z-20 mt-1 w-56 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-lg">
          <button type="button" className={item} onClick={() => { setOpen(false); onToggle(); }}>
            {it.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />} {it.isActive ? 'Pause integration' : 'Resume integration'}
          </button>
          {it.type !== 'google_sheet' && (
            <button type="button" className={item} onClick={() => { setOpen(false); onRotate(); }}>
              <RefreshCw className="h-4 w-4" /> Regenerate URL &amp; key
            </button>
          )}
          <button type="button" className={cn(item, 'text-red-600 hover:bg-red-50')} onClick={() => { setOpen(false); onDelete(); }}>
            <Trash2 className="h-4 w-4" /> Delete integration
          </button>
        </div>
      )}
    </div>
  );
}

const TABS = [
  ['leads', 'Leads'],
  ['setup', 'Setup'],
  ['settings', 'Settings'],
  ['activity', 'Activity'],
];

export default function IntegrationDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can } = useAuth();
  const canEdit = can('leads.edit');
  const tab = TABS.some(([k]) => k === params.get('tab')) ? params.get('tab') : null;

  const q = useQuery({ queryKey: ['integration', id], queryFn: () => integrationsApi.get(id), refetchInterval: 15000 });
  const it = q.data;

  // Coming back from "Connect with Facebook".
  useEffect(() => {
    const status = params.get('meta');
    if (!status) return;
    if (status === 'connected') {
      toast.success(`Connected with Facebook — ${params.get('pages') || 0} page(s)${params.get('webhook') === '1' ? ', webhook registered' : ''}`);
    } else {
      toast.error(params.get('message') || 'Facebook connection failed', { duration: 8000 });
    }
    const next = new URLSearchParams(params);
    ['meta', 'pages', 'webhook', 'message'].forEach((k) => next.delete(k));
    next.set('tab', 'setup');
    setParams(next, { replace: true });
    qc.invalidateQueries({ queryKey: ['integration', id] });
  }, [params, setParams, qc, id]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['integration', id] });
    qc.invalidateQueries({ queryKey: ['integrations'] });
  };
  const toggleMut = useMutation({
    mutationFn: (isActive) => integrationsApi.update(id, { isActive }),
    onSuccess: (r) => { toast.success(r.isActive ? 'Integration resumed' : 'Integration paused — new leads are ignored'); invalidate(); },
    onError: (e) => toast.error(errText(e)),
  });
  const rotateMut = useMutation({
    mutationFn: () => integrationsApi.rotate(id),
    onSuccess: () => { toast.success('New URL and key generated'); invalidate(); },
    onError: (e) => toast.error(errText(e)),
  });
  const removeMut = useMutation({
    mutationFn: () => integrationsApi.remove(id),
    onSuccess: () => { toast.success('Integration deleted'); qc.invalidateQueries({ queryKey: ['integrations'] }); navigate('/leads/integrations', { replace: true }); },
    onError: (e) => toast.error(errText(e)),
  });

  if (q.isLoading) return <div className="p-6 text-[13px] text-slate-500">Loading…</div>;
  if (q.isError || !it) {
    return <div className="p-6 text-[13px] text-red-600">{errText(q.error)} — <Link to="/leads/integrations" className="underline">back to integrations</Link></div>;
  }

  // New integrations open on Setup; once leads flow, Leads is the natural first view.
  const activeTab = tab || (it.stats?.leads ? 'leads' : 'setup');
  const setTab = (k) => { const next = new URLSearchParams(params); next.set('tab', k); setParams(next, { replace: true }); };

  const m = it.meta || {};
  const statusChip = (() => {
    if (it.type === 'google_sheet') {
      return it.sheet?.lastError
        ? <Chip className="border-red-200 bg-red-50 text-red-700">Can't read the sheet</Chip>
        : <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">Reading every 10 sec{it.sheet?.lastSyncAt ? ` · last ${ago(it.sheet.lastSyncAt)}` : ''}</Chip>;
    }
    if (it.type === 'meta') {
      return m.connected
        ? <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">Connected · {(m.pages || []).filter((p) => p.enabled).length} page(s)</Chip>
        : <Chip className="border-amber-200 bg-amber-50 text-amber-800">Not connected</Chip>;
    }
    return it.stats?.lastLeadAt
      ? <Chip className="border-emerald-200 bg-emerald-50 text-emerald-700">Receiving leads</Chip>
      : <Chip className="border-amber-200 bg-amber-50 text-amber-800">Waiting for first lead</Chip>;
  })();

  return (
    <div>
      <PageBar title="Integrations" crumbs={[{ label: 'Integrations', to: '/leads/integrations' }, { label: it.name }]} />

      <div className="px-4 py-6 sm:px-6">
        <div className="mb-6 flex items-start gap-4">
          <IntegrationLogo type={it.type} className="h-12 w-12 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-h2 text-slate-900">{it.name}</h2>
            {it.description && <p className="text-[13px] text-slate-500">{it.description}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Chip className="border-slate-200 bg-white text-slate-700">{it.typeLabel}</Chip>
              <Chip className={it.isActive ? 'border-emerald-200 bg-emerald-50 text-emerald-700' : 'border-slate-200 bg-slate-100 text-slate-600'}>
                {it.isActive ? 'Live' : 'Paused'}
              </Chip>
              {statusChip}
              {it.type === 'meta' && m.appId && <Chip className="border-slate-200 bg-white text-slate-600">App ID: {m.appId}</Chip>}
            </div>
          </div>
          {canEdit && (
            <ActionsMenu
              it={it}
              onToggle={() => toggleMut.mutate(!it.isActive)}
              onRotate={async () => {
                if (await confirm({
                  title: 'Generate a new URL and key?',
                  message: it.type === 'meta'
                    ? 'The webhook URL changes. If you are connected with Facebook, the new URL is registered on your app automatically.'
                    : 'The current URL and key stop working immediately. You must paste the new ones into the platform.',
                  confirmLabel: 'Regenerate',
                })) rotateMut.mutate();
              }}
              onDelete={async () => {
                if (await confirm({ title: `Delete “${it.name}”?`, message: 'Leads already created stay in the CRM. New leads from this integration will be rejected.' })) removeMut.mutate();
              }}
            />
          )}
        </div>

        {it.publicBaseIsLocal && it.type !== 'google_sheet' && (
          <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              The server’s public address is a local one that {it.type === 'meta' ? 'Meta' : 'Google'} cannot reach. Set <code className="rounded bg-amber-100 px-1">PUBLIC_BASE_URL</code> on
              the server to its public HTTPS address and restart it.
            </p>
          </div>
        )}

        <div className="mb-5 flex gap-1 border-b border-slate-200">
          {TABS.map(([k, label]) => (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={cn(
                '-mb-px border-b-[3px] px-4 py-2.5 text-[13px] font-semibold transition-colors',
                activeTab === k ? 'border-brand-600 text-slate-900' : 'border-transparent text-slate-500 hover:text-slate-800'
              )}
            >
              {label}
              {k === 'leads' && it.stats?.leads ? <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 text-[11.5px] text-slate-600">{it.stats.leads}</span> : null}
            </button>
          ))}
        </div>

        {activeTab === 'leads' && <LeadsTab it={it} canEdit={canEdit} />}
        {activeTab === 'setup' && (
          <div className="card max-w-4xl">
            {it.type === 'google_ads' && <GoogleSetup it={it} />}
            {it.type === 'meta' && <MetaSetup it={it} canEdit={canEdit} />}
            {it.type === 'google_sheet' && <SheetSetup it={it} canEdit={canEdit} />}
          </div>
        )}
        {activeTab === 'settings' && <SettingsTab it={it} canEdit={canEdit} />}
        {activeTab === 'activity' && <ActivityTab it={it} />}
      </div>
    </div>
  );
}
