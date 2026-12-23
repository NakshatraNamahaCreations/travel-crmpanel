import { ClientPaged } from '../../components/ui/Pagination.jsx';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { AlertTriangle, Loader2, RefreshCw } from 'lucide-react';
import { leadReportApi } from '../../api/leads.js';
import { channelMeta } from '../../config/leadChannels.js';
import ChannelBadge, { ChannelIcon } from '../../components/leads/ChannelBadge.jsx';
import WeeklyChannelChart from '../../components/leads/WeeklyChannelChart.jsx';
import LeadJourneyDrawer from '../../components/leads/LeadJourneyDrawer.jsx';
import ImportLeadsMenu from '../../components/leads/ImportLeadsMenu.jsx';
import { cn } from '../../lib/cn.js';

// "This month" (the default) is the same calendar month the Dashboard and Sales Report open on,
// so leads and conversion match across the three pages.
const RANGES = [
  { days: 'month', label: 'This month' },
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
];

const inr = (n) => '₹' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const lakh = (n) => {
  const v = Number(n) || 0;
  return v >= 100000 ? '₹' + (v / 100000).toFixed(1) + 'L' : inr(v);
};
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '');
const fmtWhen = (d) => {
  if (!d) return '';
  const mins = Math.round((Date.now() - new Date(d).getTime()) / 60000);
  if (mins < 60) return mins + ' min ago';
  if (mins < 1440) return Math.round(mins / 60) + ' hr ago';
  if (mins < 2880) return 'Yesterday';
  return fmtDate(d);
};

const TONE = {
  good: { bg: 'bg-emerald-50', fg: 'text-emerald-700' },
  info: { bg: 'bg-sky-50', fg: 'text-sky-700' },
  warn: { bg: 'bg-amber-50', fg: 'text-amber-700' },
  bad: { bg: 'bg-red-50', fg: 'text-red-700' },
};

const STATUS_PILL = {
  new_query: 'bg-sky-50 text-sky-700',
  in_progress: 'bg-amber-50 text-amber-700',
  converted: 'bg-emerald-50 text-emerald-700',
  in_conversation: 'bg-cyan-50 text-cyan-700',
  on_trip: 'bg-emerald-50 text-emerald-700',
  past: 'bg-slate-100 text-slate-600',
  dropped: 'bg-red-50 text-red-600',
  canceled: 'bg-red-50 text-red-600',
};

function Delta({ value, inverse }) {
  if (value === null || value === undefined) return null;
  // On cost per lead, down is good — so the colour follows the meaning, not the sign.
  const good = inverse ? value < 0 : value > 0;
  if (value === 0) return <span className="text-slate-400">no change</span>;
  return (
    <b className={good ? 'text-emerald-300' : 'text-rose-300'}>
      {value > 0 ? '▲' : '▼'} {Math.abs(value)}%
    </b>
  );
}

export default function LeadSourcesPage() {
  const [days, setDays] = useState('month');
  const [credit, setCredit] = useState('last');
  const [channel, setChannel] = useState(null);
  const [openLead, setOpenLead] = useState(null);

  const now = new Date();
  const period = days === 'month'
    ? { after: format(startOfMonth(now), 'yyyy-MM-dd'), before: format(endOfMonth(now), 'yyyy-MM-dd') }
    : { days };

  const reportQuery = useQuery({
    queryKey: ['lead-report', period, credit],
    queryFn: () => leadReportApi.report({ ...period, credit }),
  });

  const recentQuery = useQuery({
    queryKey: ['lead-recent', period, credit, channel],
    queryFn: () => leadReportApi.recent({ ...period, credit, channel: channel || undefined, limit: 200 }),
  });

  const report = reportQuery.data;
  const summary = report?.summary;

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Where are your leads coming from?</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {report?.range
              ? `${fmtDate(report.range.after)} to ${fmtDate(report.range.before)}`
              : 'Loading the period…'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ImportLeadsMenu />
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.days}
                onClick={() => setDays(r.days)}
                className={cn('rounded-md px-3 py-1.5 text-[12.5px] font-medium',
                  days === r.days ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}
              >
                {r.label}
              </button>
            ))}
          </div>

          {/* Which visit gets the credit. Both ends are stored, so this is a free switch and
              not a different report. */}
          <div
            className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
            title="Which visit gets the credit when somebody came more than once"
          >
            {[['last', 'Credit: Last source'], ['first', 'First source']].map(([key, label]) => (
              <button
                key={key}
                onClick={() => setCredit(key)}
                className={cn('rounded-md px-3 py-1.5 text-[12.5px] font-medium',
                  credit === key ? 'bg-slate-900 text-white' : 'text-slate-600 hover:text-slate-900')}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            className="btn-secondary"
            onClick={() => { reportQuery.refetch(); recentQuery.refetch(); }}
            disabled={reportQuery.isFetching}
          >
            <RefreshCw size={14} className={reportQuery.isFetching ? 'animate-spin' : undefined} /> Refresh
          </button>
        </div>
      </div>

      {reportQuery.isLoading && (
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 size={18} className="mr-2 animate-spin" /> Working out where your leads came from…
        </div>
      )}

      {reportQuery.error && (
        <div className="card flex items-start gap-2 border-red-200 bg-red-50 text-[13px] text-red-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" />
          <span>
            {reportQuery.error.response?.data?.message || reportQuery.error.message}
            <button className="ml-2 underline" onClick={() => reportQuery.refetch()}>Try again</button>
          </span>
        </div>
      )}

      {report && (
        <>
          {/* Headline: a sentence first, numbers second. The sentence is what a client reads. */}
          <div className="grid gap-5 rounded-2xl bg-gradient-to-br from-[#0D1B3E] to-[#15306B] px-6 py-5 text-white lg:grid-cols-[1.4fr_repeat(4,1fr)] lg:items-center">
            <p className="text-[15px] leading-relaxed text-slate-200">
              {summary.leads === 0 ? (
                <>No leads arrived in this period yet. Once the tracking code is live on your website, this
                  is where they will show up.</>
              ) : (
                <>
                  You got <b className="text-white">{summary.leads.toLocaleString('en-IN')} leads</b>.{' '}
                  {summary.topChannel && (
                    <><span className="font-semibold text-sky-300">{channelMeta(summary.topChannel).label}</span>
                      {' '}brought the most. </>
                  )}
                  {summary.cheapestChannel && (
                    <><span className="font-semibold text-sky-300">{channelMeta(summary.cheapestChannel).label}</span>
                      {' '}gives the cheapest leads. </>
                  )}
                  {summary.bestConvertingChannel && (
                    <><span className="font-semibold text-sky-300">{channelMeta(summary.bestConvertingChannel).label}</span>
                      {' '}turns into customers most often.</>
                  )}
                </>
              )}
            </p>

            {[
              { label: 'Total leads', value: summary.leads.toLocaleString('en-IN'), foot: <><Delta value={summary.leadsDeltaPct} /> {summary.leadsDeltaPct !== null ? 'vs previous period' : 'no earlier data'}</> },
              { label: 'Cost per lead', value: summary.costPerLead === null ? '—' : inr(summary.costPerLead), foot: summary.costPerLead === null ? 'enter ad spend to see this' : <><Delta value={summary.costPerLeadDeltaPct} inverse /> {summary.costPerLeadDeltaPct !== null ? 'vs previous' : 'no earlier data'}</> },
              { label: 'Became customers', value: summary.conversion, foot: summary.conversionPct + '% of leads' },
              { label: 'Revenue from leads', value: lakh(summary.revenue), foot: 'from ' + summary.conversion + ' sale' + (summary.conversion === 1 ? '' : 's') },
            ].map((s) => (
              <div key={s.label}>
                <div className="text-[11.5px] text-slate-400">{s.label}</div>
                <div className="mt-0.5 text-[26px] font-semibold leading-none">{s.value}</div>
                <div className="mt-1 text-[11.5px] text-slate-400">{s.foot}</div>
              </div>
            ))}
          </div>

          {/* Channel cards */}
          <div className="mb-2.5 mt-5">
            <h2 className="text-[15px] font-semibold text-slate-900">Leads by source</h2>
            <p className="text-[12px] text-slate-500">Tap a source to see only its leads below</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {report.channels.map((c) => {
              const max = Math.max(1, ...report.channels.map((x) => x.leads));
              const selected = channel === c.key;
              return (
                <button
                  key={c.key}
                  onClick={() => setChannel(selected ? null : c.key)}
                  className={cn(
                    'card card-compact min-w-0 text-left transition',
                    selected ? 'border-sky-400 ring-[3px] ring-sky-200' : 'hover:border-slate-300'
                  )}
                  aria-pressed={selected}
                >
                  <div className="flex items-start gap-2.5">
                    <ChannelIcon channel={c.key} size="md" />
                    <span className="min-w-0">
                      <b className="block text-[13.5px] font-semibold leading-tight text-slate-900">{c.label}</b>
                      <small className="block text-[11px] text-slate-500">{c.description}</small>
                    </span>
                  </div>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-[26px] font-semibold leading-none text-slate-900">{c.leads}</span>
                    <span className="text-[12px] text-slate-500">leads · {c.sharePct}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-slate-100">
                    <span className="block h-full rounded-r" style={{ width: (c.leads / max) * 100 + '%', background: c.color }} />
                  </div>

                  <div className="mt-3 grid grid-cols-3 gap-1.5 border-t border-slate-100 pt-2.5">
                    <span className="text-[10.5px] text-slate-500">
                      Cost / lead
                      <b className="block text-[13px] font-semibold text-slate-800">
                        {c.costPerLead === null ? (c.paid ? '—' : 'Free') : inr(c.costPerLead)}
                      </b>
                    </span>
                    <span className="text-[10.5px] text-slate-500">
                      Customers
                      <b className="block text-[13px] font-semibold text-slate-800">
                        {c.conversion} <span className="font-normal text-[11px] text-slate-400">{c.conversionPct}%</span>
                      </b>
                    </span>
                    <span className="text-[10.5px] text-slate-500">
                      Revenue
                      <b className="block text-[13px] font-semibold text-slate-800">{lakh(c.revenue)}</b>
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Chart + insights */}
          <div className="mt-5 grid gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="card min-w-0">
              <div className="mb-1">
                <h2 className="text-[15px] font-semibold text-slate-900">Leads every week</h2>
                <p className="text-[12px] text-slate-500">Each bar is one period, split by source</p>
              </div>
              <WeeklyChannelChart buckets={report.weekly?.buckets || []} onSelectChannel={setChannel} />
            </div>

            <div className="card min-w-0">
              <div className="mb-2">
                <h2 className="text-[15px] font-semibold text-slate-900">What this means</h2>
                <p className="text-[12px] text-slate-500">Worked out from the numbers, not written in advance</p>
              </div>
              <div className="divide-y divide-slate-100">
                {(report.insights || []).map((ins, i) => {
                  const tone = TONE[ins.tone] || TONE.info;
                  return (
                    <div key={i} className="flex gap-3 py-3">
                      <span className={cn('grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-[14px] font-bold', tone.bg, tone.fg)}>
                        {ins.icon}
                      </span>
                      <div className="min-w-0">
                        <b className="text-[13px] font-semibold text-slate-900">{ins.title}</b>
                        <p className="mt-0.5 text-[12.5px] text-slate-600">{ins.body}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </>
      )}

      {/* Recent leads */}
      <div className="card card-flush rt-wrap mt-5 overflow-x-auto">
        <div className="flex flex-wrap items-start gap-3 px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-slate-900">
              {channel ? `Latest leads from ${channelMeta(channel).label}` : 'Latest leads'}
            </h2>
            <p className="text-[12px] text-slate-500">
              Who came in, from where, and who is handling them. Tap a row for the full story.
            </p>
          </div>
          {channel && (
            <button className="btn-secondary ml-auto" onClick={() => setChannel(null)}>Show all sources</button>
          )}
        </div>

        <ClientPaged rows={recentQuery.data?.items || []}>{(pageRows) => (
        <table className="rt w-full border-collapse text-[12.5px]">
          <thead>
            <tr className="border-y border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
              <th className="whitespace-nowrap px-4 py-2.5">Lead</th>
              <th className="whitespace-nowrap px-4 py-2.5">Came from</th>
              <th className="whitespace-nowrap px-4 py-2.5">Campaign</th>
              <th className="whitespace-nowrap px-4 py-2.5">Assigned to</th>
              <th className="whitespace-nowrap px-4 py-2.5">First call</th>
              <th className="whitespace-nowrap px-4 py-2.5">Status</th>
              <th className="whitespace-nowrap px-4 py-2.5">When</th>
            </tr>
          </thead>
          <tbody>
            {recentQuery.isLoading && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading leads…</td></tr>
            )}
            {recentQuery.error && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-red-600">
                {recentQuery.error.response?.data?.message || recentQuery.error.message}
              </td></tr>
            )}
            {recentQuery.data && !recentQuery.data.items.length && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">
                {channel
                  ? `No leads from ${channelMeta(channel).label} in this period.`
                  : 'No leads in this period yet.'}
              </td></tr>
            )}
            {pageRows.map((l) => (
              <tr
                key={l._id}
                onClick={() => setOpenLead(l._id)}
                className="cursor-pointer border-b border-slate-100 last:border-0 md:hover:bg-slate-50/70"
              >
                <td data-card="title" className="px-4 py-2.5">
                  <b className="font-semibold text-slate-900">{l.guest?.name || 'Unnamed'}</b>
                  <div className="text-[11.5px] text-slate-500">
                    {(l.destinations || []).map((d) => d.name).join(', ') || 'No destination yet'}
                  </div>
                </td>
                <td data-th="Came from" className="px-4 py-2.5">
                  <ChannelBadge channel={l.channel} />
                  {l.untracked && (
                    <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700">
                      untracked
                    </span>
                  )}
                </td>
                <td data-th="Campaign" className="px-4 py-2.5 text-slate-500">
                  {l.campaign || <span className="text-slate-300">—</span>}
                </td>
                <td data-th="Assigned to" className="px-4 py-2.5 text-slate-700">
                  {l.owner?.name || <span className="text-amber-700">Unassigned</span>}
                </td>
                <td data-th="First call" className="px-4 py-2.5">
                  {!l.assignment?.firstCallLabel ? <span className="text-slate-300">—</span>
                    : l.assignment.late
                      ? <span className="rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-medium text-red-700">{l.assignment.firstCallLabel}</span>
                      : <span className="text-slate-500">{l.assignment.firstCallLabel}</span>}
                </td>
                <td data-th="Status" className="px-4 py-2.5">
                  <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', STATUS_PILL[l.status] || 'bg-slate-100 text-slate-600')}>
                    {l.statusLabel}
                  </span>
                </td>
                <td data-th="When" className="px-4 py-2.5 text-slate-500">{fmtWhen(l.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        )}</ClientPaged>

        {recentQuery.data?.truncated && (
          <p className="px-4 py-2.5 text-[12px] text-slate-500">
            Showing the {recentQuery.data.items.length} most recent of {recentQuery.data.total}.
          </p>
        )}
      </div>

      {openLead && <LeadJourneyDrawer leadId={openLead} onClose={() => setOpenLead(null)} />}
    </div>
  );
}
