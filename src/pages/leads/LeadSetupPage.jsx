import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Activity, AlertTriangle, ArrowRight, Check, Copy, Loader2, ListFilter,
} from 'lucide-react';
import { leadSetupApi, leadReportApi } from '../../api/leads.js';
import ChannelBadge from '../../components/leads/ChannelBadge.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';

// The one-time-per-client screen. Everything here is read-only: the page tells a manager what
// is still missing and links to the page that fixes it. No mutation lives on this screen, so a
// half-finished checklist can never be made worse by reading it.

const STATUS_PILL = {
  ok: { className: 'pill-success', label: 'Done' },
  warn: { className: 'pill-warning', label: 'Action needed' },
  todo: { className: 'pill-neutral', label: 'Not started' },
};

/** Clamp anything the server sends into a width a progress bar can take. */
const meterWidth = (value) => Math.min(100, Math.max(0, Number(value) || 0));

/** The round chip at the start of a checklist row: tick, bang, or an empty circle. */
function StatusChip({ status }) {
  if (status === 'ok') {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-emerald-100 text-emerald-700">
        <Check size={15} strokeWidth={3} />
      </span>
    );
  }
  if (status === 'warn') {
    return (
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-amber-100 text-[14px] font-bold leading-none text-amber-700">
        !
      </span>
    );
  }
  return <span className="h-7 w-7 shrink-0 rounded-full border-2 border-slate-200 bg-slate-50" />;
}

function StatusPill({ status }) {
  const pill = STATUS_PILL[status] || STATUS_PILL.todo;
  return <span className={cn(pill.className, 'whitespace-nowrap')}>{pill.label}</span>;
}

function Meter({ value, className }) {
  const width = meterWidth(value);
  return (
    <div className={cn('h-2 w-full overflow-hidden rounded-full bg-brand-100', className)} title={`${width}%`}>
      <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${width}%` }} />
    </div>
  );
}

/** Clipboard access is blocked in plenty of real browsers (http origins, locked-down kiosks),
 *  and a setup page that throws while an admin copies a snippet is worse than one that says so. */
async function copyToClipboard(text) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success('Copied');
  } catch {
    toast.error('Copy failed — your browser blocked clipboard access. Select the snippet and copy it by hand.');
  }
}

/** The snippet a checklist item asks the client to paste into their website. */
function CodeBlock({ code }) {
  return (
    <div className="mt-2.5 overflow-hidden rounded-lg bg-slate-900">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 px-3 py-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-400">Paste this</span>
        <button type="button" className="btn-secondary px-2 py-1 text-[11px]" onClick={() => copyToClipboard(code)}>
          <Copy size={12} /> Copy
        </button>
      </div>
      <pre className="max-h-64 overflow-auto px-3 py-2.5 font-mono text-[11.5px] leading-relaxed text-slate-100">
        <code className="whitespace-pre-wrap break-words">{code}</code>
      </pre>
    </div>
  );
}

/** One plain sentence about what is losing the source, built only from the parts that exist.
 *  `worstPoint` is null whenever no single form dominates, and `missing` is 0 on a clean tenant. */
function healthSentence(health) {
  if (!health) return '';
  const missing = Number(health.missing) || 0;
  const total = Number(health.total) || 0;

  if (!missing) {
    if (!total) return 'No leads in this window yet, so there is nothing to check.';
    return `All ${total} lead${total === 1 ? '' : 's'} came in with a known source. Nothing to fix here.`;
  }

  const parts = [`${missing} lead${missing === 1 ? '' : 's'} had no source.`];
  const worstName = health.worstPoint?.formName;
  const worstCount = Number(health.worstPoint?.count) || 0;

  if (worstName && worstCount > 0) {
    parts.push(`${worstCount} of them came from the ${worstName}.`);
    const projected = Number(health.projectedPct);
    const current = Number(health.pct) || 0;
    if (Number.isFinite(projected) && projected > current) {
      parts.push(`Fixing that one form takes this to ${projected}%.`);
    }
  } else {
    parts.push('They are spread across your capture points, so there is no single form to blame.');
  }
  return parts.join(' ');
}

const errText = (e, fallback) => e?.response?.data?.message || e?.message || fallback;

export default function LeadSetupPage() {
  const { can } = useAuth();
  // permissions is an array on the user; can() does the lookup.
  const canEdit = can('leads.edit');

  const setupQuery = useQuery({ queryKey: ['lead-setup'], queryFn: leadSetupApi.checklist });
  // The checklist carries a health snapshot, but the live figure is its own endpoint so the
  // right-hand card can refresh without re-running the whole checklist.
  const healthQuery = useQuery({ queryKey: ['lead-health'], queryFn: () => leadReportApi.health() });

  if (setupQuery.isLoading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 size={20} className="mr-2 animate-spin" /> Loading…
      </div>
    );
  }

  if (setupQuery.error) {
    return (
      <div className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-[13px] text-red-800">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" />
        <div>{errText(setupQuery.error, 'Could not read the setup checklist')}</div>
      </div>
    );
  }

  const setup = setupQuery.data || {};
  const progress = setup.progress || {};
  const items = Array.isArray(setup.items) ? setup.items : [];
  const order = Array.isArray(setup.order) ? setup.order : [];

  const done = Number(progress.done) || 0;
  const total = Number(progress.total) || 0;
  const open = Math.max(0, total - done);

  // Prefer the dedicated health call; fall back to the snapshot the checklist already carries
  // so the card still reads correctly while that query loads or fails.
  const health = healthQuery.data || setup.health || null;
  const byForm = Array.isArray(health?.byForm) ? health.byForm : [];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-h1 text-slate-900">Setup checklist</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Do this once per client, then tracking and assignment run on their own.
        </p>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        {/* ---- the checklist ---- */}
        <div className="card min-w-0">
          <h2 className="heading-h3">
            {done} of {total} done
          </h2>
          <p className="mt-1 text-[13px] text-slate-500">
            {total === 0
              ? 'Nothing on the checklist yet.'
              : open === 0
                ? 'Every step is finished — leads are being tracked and handed out on their own.'
                : `${open} item${open === 1 ? '' : 's'} still open.`}
          </p>
          <Meter value={progress.pct} className="mt-3" />

          {items.length === 0 ? (
            <p className="mt-6 text-center text-[13px] text-slate-400">
              No checklist steps came back for this company.
            </p>
          ) : (
            <ul className="mt-5 divide-y divide-slate-100">
              {items.map((item, i) => (
                <li key={item.key || `item-${i}`} className="flex items-start gap-3 py-3.5 first:pt-0 last:pb-0">
                  <StatusChip status={item.status} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1.5">
                      <p className="min-w-0 text-[13.5px] font-semibold text-slate-900">{item.title}</p>
                      <StatusPill status={item.status} />
                    </div>
                    {item.body && <p className="mt-1 text-[13px] leading-snug text-slate-500">{item.body}</p>}

                    {item.action?.to && (
                      canEdit ? (
                        <Link to={item.action.to} className="btn-primary mt-2.5 px-2.5 py-1.5 text-[12px]">
                          {item.action.label || 'Open'} <ArrowRight size={13} />
                        </Link>
                      ) : (
                        <p className="mt-2 text-[12px] text-slate-400">
                          Ask an administrator to finish this step.
                        </p>
                      )
                    )}

                    {item.code && <CodeBlock code={item.code} />}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* ---- the two side cards ---- */}
        <div className="min-w-0 space-y-5">
          {/* How the source is decided */}
          <div className="card min-w-0">
            <h2 className="heading-h3 flex items-center gap-2">
              <ListFilter size={16} className="shrink-0 text-slate-300" /> How the source is decided
            </h2>
            {order.length === 0 ? (
              <p className="mt-4 text-[13px] text-slate-400">No classification steps came back.</p>
            ) : (
              <>
                <ol className="mt-3.5 space-y-3">
                  {order.map((step, i) => (
                    <li key={`${step.channel || 'step'}-${i}`} className="flex items-start gap-2.5">
                      <span className="mt-px grid h-5 w-5 shrink-0 place-items-center rounded-full bg-slate-100 text-[11px] font-bold tabular-nums text-slate-500">
                        {i + 1}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[13px] leading-snug text-slate-700">{step.test}</p>
                        <div className="mt-1.5 text-[12.5px] text-slate-600">
                          <ChannelBadge channel={step.channel} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
                <p className="mt-3.5 text-[12px] leading-snug text-slate-400">
                  Checked top to bottom — the first test that matches wins, and the rest are skipped.
                </p>
              </>
            )}
          </div>

          {/* Tracking health */}
          <div className="card min-w-0">
            <h2 className="heading-h3 flex items-center gap-2">
              <Activity size={16} className="shrink-0 text-slate-300" /> Tracking health
            </h2>

            {healthQuery.isLoading && !health && (
              <p className="mt-4 flex items-center text-[13px] text-slate-400">
                <Loader2 size={15} className="mr-2 animate-spin" /> Loading…
              </p>
            )}

            {healthQuery.error && !health && (
              <div className="mt-3.5 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-[12.5px] text-red-800">
                <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                <span>{errText(healthQuery.error, 'Could not read the tracking health figure')}</span>
              </div>
            )}

            {health && (
              <>
                <div className="mt-3.5 flex items-end gap-2">
                  <span className="text-[34px] font-bold leading-none tracking-tight text-slate-900">
                    {Number(health.pct) || 0}%
                  </span>
                  <span className="pb-0.5 text-[12.5px] leading-snug text-slate-500">
                    of leads have a known source
                  </span>
                </div>
                <Meter value={health.pct} className="mt-3" />
                <p className="mt-3 text-[13px] leading-snug text-slate-600">{healthSentence(health)}</p>

                <div className="card card-flush rt-wrap mt-4 overflow-x-auto">
                  <table className="rt w-full border-collapse text-[12.5px]">
                    <thead>
                      <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                        <th className="px-3 py-2">Form</th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">Total</th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">Tracked</th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">Untracked</th>
                      </tr>
                    </thead>
                    <tbody>
                      {byForm.length === 0 ? (
                        <tr>
                          <td colSpan={4} className="px-3 py-8 text-center text-slate-400">
                            No form has taken a lead in this window yet.
                          </td>
                        </tr>
                      ) : (
                        byForm.map((row, i) => (
                          <tr key={row.formName || `form-${i}`} className="border-b border-slate-100 last:border-0">
                            <td data-card="title" className="px-3 py-2 font-medium text-slate-900">
                              {row.formName || 'Unnamed form'}
                            </td>
                            <td data-th="Total" className="px-3 py-2 text-right tabular-nums text-slate-700">
                              {Number(row.count) || 0}
                            </td>
                            <td data-th="Tracked" className="px-3 py-2 text-right tabular-nums text-slate-700">
                              {Number(row.tracked) || 0}
                            </td>
                            <td
                              data-th="Untracked"
                              className={cn(
                                'px-3 py-2 text-right tabular-nums',
                                Number(row.untracked) > 0 ? 'font-semibold text-amber-700' : 'text-slate-400'
                              )}
                            >
                              {Number(row.untracked) || 0}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
