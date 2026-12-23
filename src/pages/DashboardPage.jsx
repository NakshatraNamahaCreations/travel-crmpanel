import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import {
  ArrowRight, ChevronRight, Plus, RefreshCw,
  PhoneCall, Wallet, PlaneTakeoff, PlaneLanding, AlertCircle, MapPin, CalendarDays,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';
import { reportsApi } from '../api/reports.js';
import { queriesApi } from '../api/queries.js';
import { money } from '../lib/pricing.js';
import { tripNo } from '../lib/format.js';
import { cn } from '../lib/cn.js';

const TONES = {
  brand: 'bg-brand-50 text-brand-600 ring-brand-100',
  green: 'bg-emerald-50 text-emerald-600 ring-emerald-100',
  amber: 'bg-amber-50 text-amber-600 ring-amber-100',
  violet: 'bg-violet-50 text-violet-600 ring-violet-100',
  rose: 'bg-rose-50 text-rose-600 ring-rose-100',
  sky: 'bg-sky-50 text-sky-600 ring-sky-100',
};

// Pipeline stages in the order a trip moves through them, with the bar colour for each.
const STAGES = [
  { value: 'new_query', label: 'New Query', bar: 'bg-brand-500' },
  { value: 'in_progress', label: 'In Progress', bar: 'bg-amber-400' },
  { value: 'converted', label: 'Converted', bar: 'bg-emerald-500' },
  { value: 'in_conversation', label: 'In Conversation', bar: 'bg-cyan-400' },
  { value: 'on_trip', label: 'On Trip', bar: 'bg-violet-500' },
  { value: 'past', label: 'Past Trips', bar: 'bg-slate-400' },
  { value: 'canceled', label: 'Canceled', bar: 'bg-rose-400' },
  { value: 'dropped', label: 'Dropped', bar: 'bg-rose-300' },
  { value: 'dead', label: 'Dead Leads', bar: 'bg-zinc-400' },
];
const STATUS_PILL = {
  new_query: 'bg-blue-50 text-blue-700 ring-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  converted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  in_conversation: 'bg-cyan-50 text-cyan-700 ring-cyan-200',
  on_trip: 'bg-violet-50 text-violet-700 ring-violet-200',
  past: 'bg-slate-50 text-slate-600 ring-slate-200',
  canceled: 'bg-red-50 text-red-700 ring-red-200',
  dropped: 'bg-red-50 text-red-700 ring-red-200',
};

function Panel({ title, subtitle, to, linkLabel = 'View all', children, className, bodyClass }) {
  return (
    <section className={cn('card card-flush overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 px-6 pb-2 pt-5">
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 className="text-[16px] font-semibold tracking-tight text-slate-900">{title}</h2>
          {subtitle && <p className="text-[13px] text-slate-500">{subtitle}</p>}
        </div>
        {to && (
          <Link to={to} className="group flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">
            {linkLabel} <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      <div className={bodyClass ?? 'px-6 pb-6 pt-3'}>{children}</div>
    </section>
  );
}

function Kpi({ label, value, hint, to }) {
  return (
    <Link to={to} className="group min-w-0 px-0 py-1 transition sm:border-l sm:border-slate-200 sm:px-8 sm:first:border-l-0 sm:first:pl-0">
      <p className="text-[13.5px] font-medium text-slate-600">{label}</p>
      <p className="mt-2 truncate text-[26px] font-semibold leading-none tracking-tight tabular-nums text-slate-900 group-hover:text-brand-600">{value}</p>
      {hint && <p className="mt-2 text-[13px] text-slate-500">{hint}</p>}
    </Link>
  );
}

// One line of "Today's work": icon, label, count, chevron.
function WorkRow({ icon: Icon, tone, label, sub, value, to, alert }) {
  return (
    <Link to={to} className="group flex items-center gap-3 px-5 py-3 transition hover:bg-slate-50">
      <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ring-1 ring-inset', TONES[tone])}>
        <Icon size={17} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13.5px] font-medium text-slate-800">{label}</span>
        {sub && <span className="block text-[12px] text-slate-400">{sub}</span>}
      </span>
      <span className={cn('text-[15px] font-bold tabular-nums', alert ? 'text-rose-600' : 'text-slate-900')}>{value}</span>
      <ChevronRight size={16} className="text-slate-300 group-hover:text-brand-500" />
    </Link>
  );
}

// Small labelled number inside the "Next 7 days" grid.
function Mini({ label, value, to }) {
  return (
    <Link to={to} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3.5 py-3 transition hover:border-brand-200 hover:bg-brand-50/40">
      <span className="block text-[12px] font-medium text-slate-500">{label}</span>
      <span className="mt-0.5 block text-lg font-bold tabular-nums text-slate-900">{value}</span>
    </Link>
  );
}

// The server counts calendar periods (week from Monday, month from the 1st), the same month
// the Sales Report and Lead Sources open on, so the labels say so.
const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month']];
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export default function DashboardPage() {
  const { user, can } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const [period, setPeriod] = useState('month');
  const [paused, setPaused] = useState(false);

  const { data, isLoading, dataUpdatedAt, refetch, isFetching } = useQuery({ queryKey: ['dashboard'], queryFn: () => reportsApi.dashboard(), refetchInterval: paused ? false : 60000 });
  const statsQ = useQuery({ queryKey: ['queries-stats'], queryFn: queriesApi.stats, refetchInterval: paused ? false : 30000 });
  const recentQ = useQuery({
    queryKey: ['dashboard-recent'],
    queryFn: () => queriesApi.list({ status: 'all', page: 1, limit: 6, sort: '-createdAt' }),
    refetchInterval: paused ? false : 30000,
  });
  const refreshAll = () => { refetch(); statsQ.refetch(); recentQ.refetch(); };
  // Re-render every 30s so "updated … ago" stays true.
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 30000); return () => clearInterval(t); }, []);

  const d = data || {};
  const sales = d.salesStats?.[period] || {};
  const fu = d.followups || {};
  const due = d.payments?.dueIncoming || {};
  const ts = d.tripsStarting || {};
  const te = d.tripsEnding || {};
  const live = d.liveDuePayments || {};

  const counts = Object.fromEntries((statsQ.data?.counts || []).map((c) => [c.value, c.count]));
  const total = statsQ.data?.all || 0;
  const recent = recentQ.data?.data || [];

  const dueTxt = (b) => (b?.count ? money(b.amount) : '—');

  // Line under the greeting: what is due today, in plain words.
  const waiting = [
    fu.today ? plural(fu.today, 'follow-up') : null,
    ts.today ? plural(ts.today, 'departure') : null,
    due.today?.count ? plural(due.today.count, 'payment') : null,
  ].filter(Boolean);
  const rawFirst = user?.name?.split(' ')[0] || '';
  const first = rawFirst ? rawFirst[0].toUpperCase() + rawFirst.slice(1) : '';
  const headline = `${greeting}${first ? `, ${first}` : ''}`;
  const summary = [
    waiting.length ? `Today: ${waiting.join(', ')}.` : 'No follow-ups, departures or payments due today.',
    `${plural(sales.leads ?? 0, 'new lead')} and ${plural(sales.quotes ?? 0, 'quote')} ${period === 'today' ? 'today' : `this ${period}`}.`,
    fu.yesterday ? `${plural(fu.yesterday, 'follow-up')} missed yesterday.` : 'No missed follow-ups.',
  ].join(' ');

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-12 lg:py-12">
      {/* Headline */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[14.5px] font-medium text-slate-500">{format(new Date(), 'EEEE, d MMMM')}</p>
          <h1 className="mt-1.5 text-[24px] font-semibold leading-tight text-slate-900 sm:text-[28px]">{headline}</h1>
          <p className="mt-2 max-w-4xl text-[14.5px] leading-relaxed text-slate-600">{summary}</p>
        </div>
        {can('trips.create') && (
          <Link to="/trips/new" className="btn-primary px-4 py-2.5 text-[14px]"><Plus size={16} /> Add New Query</Link>
        )}
      </div>

      {/* Period tabs + live status */}
      <div className="mt-7 flex flex-wrap items-end justify-between gap-3 border-b border-slate-200/70">
        <div className="flex gap-8 pl-0">
          {PERIODS.map(([k, label]) => (
            <button key={k} type="button" onClick={() => setPeriod(k)} data-active={period === k} className="tab-line">
              {label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-5 pb-3 text-[13.5px]">
          <span className="text-slate-500">
            <span className={cn('mr-1.5 inline-block h-2 w-2 rounded-full align-middle', paused ? 'bg-slate-300' : 'bg-emerald-500')} />
            <span className={cn('font-medium', paused ? 'text-slate-500' : 'text-emerald-600')}>{paused ? 'Paused' : 'Live'}</span>
            {dataUpdatedAt ? ` · updated ${Date.now() - dataUpdatedAt < 60000 ? 'just now' : formatDistanceToNow(dataUpdatedAt, { addSuffix: true })}` : ''}
          </span>
          <button type="button" onClick={() => setPaused((v) => !v)} className="font-medium text-brand-600 underline decoration-brand-300 underline-offset-4 hover:text-brand-700">
            {paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" onClick={refreshAll} className="flex items-center gap-1.5 font-medium text-brand-600 underline decoration-brand-300 underline-offset-4 hover:text-brand-700">
            <RefreshCw size={15} className={cn(isFetching && 'animate-spin')} /> Refresh
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="py-20 text-center text-slate-400">Loading dashboard…</div>
      ) : (
        <>
          {/* Sales numbers */}
          <div className="mb-10 mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 sm:gap-y-8 xl:grid-cols-4">
            <Kpi label="Revenue" hint="booked in this period" to="/sales-reports" value={money(sales.revenue || 0)} />
            <Kpi label="New leads" hint="enquiries in this period" to="/sales-reports" value={sales.leads ?? 0} />
            <Kpi label="Quotes sent" hint="quotations in this period" to="/sales-reports" value={sales.quotes ?? 0} />
            <Kpi label="Conversion" hint={(sales.leads ?? 0) ? 'leads turned into bookings' : 'no leads in this period'} to="/sales-reports" value={(sales.leads ?? 0) ? `${sales.conversionPct ?? 0}%` : '—'} />
          </div>

          <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-3">
            {/* Pipeline */}
            <Panel title="Trip pipeline" subtitle={`${total} trip${total === 1 ? '' : 's'} in total`} to="/trips?status=all" className="xl:col-span-2">
              <div className="mb-5 flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
                {total > 0 && STAGES.map((s) => (counts[s.value] ? (
                  <div key={s.value} className={s.bar} style={{ width: `${(counts[s.value] / total) * 100}%` }} title={`${s.label}: ${counts[s.value]}`} />
                ) : null))}
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 2xl:grid-cols-7">
                {STAGES.map((s) => (
                  <Link key={s.value} to={`/trips?status=${s.value}`} className="group min-w-0 rounded-xl border border-slate-100 px-3 py-2.5 transition hover:border-brand-200 hover:bg-brand-50/40">
                    <span className="flex items-center gap-1.5 whitespace-nowrap text-[12px] font-medium text-slate-500">
                      <span className={cn('h-2 w-2 shrink-0 rounded-full', s.bar)} /> {s.label}
                    </span>
                    <span className="mt-1 block text-xl font-bold tabular-nums text-slate-900">{counts[s.value] ?? 0}</span>
                  </Link>
                ))}
              </div>
            </Panel>

            {/* Today's work */}
            <Panel title="Today's work" subtitle={format(new Date(), 'd MMM yyyy')} bodyClass="divide-y divide-slate-100">
              <WorkRow icon={PhoneCall} tone="sky" label="Follow-ups due" sub={fu.yesterday ? `${fu.yesterday} missed yesterday` : 'Calls and reminders'} value={fu.today ?? 0} to="/reports/followups?bucket=today" alert={fu.yesterday > 0} />
              <WorkRow icon={PlaneTakeoff} tone="brand" label="Trips starting" sub="Guests travelling today" value={ts.today ?? 0} to="/reports/starting?bucket=today" />
              <WorkRow icon={PlaneLanding} tone="violet" label="Trips ending" sub="Guests returning today" value={te.today ?? 0} to="/reports/ending?bucket=today" />
              <WorkRow icon={Wallet} tone="green" label="Payments due" sub={due.today?.count ? plural(due.today.count, 'instalment') : due.overdue?.count ? `${money(due.overdue.amount)} overdue` : 'Nothing to collect'} value={dueTxt(due.today)} to={due.today?.count || !due.overdue?.count ? '/accounting/payments?filter=upcoming' : '/accounting/payments?filter=overdue'} alert={!!due.overdue?.count} />
            </Panel>

            {/* Recent enquiries */}
            <Panel title="Recent enquiries" subtitle="Newest leads and trips" to="/trips?status=all" className="xl:col-span-2" bodyClass="">
              {recent.length === 0 ? (
                <p className="px-5 py-10 text-center text-sm text-slate-400">{recentQ.isLoading ? 'Loading…' : 'No enquiries yet.'}</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[13px]">
                    <thead>
                      <tr className="bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        <th className="px-5 py-2.5">Guest</th>
                        <th className="px-3 py-2.5">Destination</th>
                        <th className="px-3 py-2.5">Travel</th>
                        <th className="px-3 py-2.5">Sales person</th>
                        <th className="px-5 py-2.5 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {recent.map((q) => {
                        const name = [q.guest?.salutation, q.guest?.name].filter(Boolean).join(' ') || '—';
                        return (
                          <tr key={q._id} className="transition hover:bg-slate-50/70">
                            <td className="px-5 py-3">
                              <Link to={`/trips/${q._id}`} className="flex items-center gap-3">
                                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                                  {(q.guest?.name || '?').split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                                </span>
                                <span className="min-w-0">
                                  <span className="block truncate font-semibold text-slate-900 hover:text-brand-600">{name}</span>
                                  <span className="block text-[11.5px] text-slate-400">#{tripNo(q.queryNumber)} · {formatDistanceToNow(new Date(q.createdAt), { addSuffix: true })}</span>
                                </span>
                              </Link>
                            </td>
                            <td className="px-3 py-3 text-slate-600">
                              <span className="flex items-center gap-1"><MapPin size={13} className="text-slate-400" />{(q.destinations || []).map((x) => x.name).join(', ') || '—'}</span>
                            </td>
                            <td className="whitespace-nowrap px-3 py-3 text-slate-600">
                              <span className="flex items-center gap-1"><CalendarDays size={13} className="text-slate-400" />{q.startDate ? format(new Date(q.startDate), 'd MMM') : 'Flexible'}{q.nights ? ` · ${q.nights}N` : ''}</span>
                            </td>
                            <td className="px-3 py-3 text-slate-600">{q.owner?.name || <span className="text-amber-600">Unassigned</span>}</td>
                            <td className="px-5 py-3 text-right">
                              <span className={cn('whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ring-1 ring-inset', STATUS_PILL[q.status] || STATUS_PILL.past)}>
                                {STAGES.find((s) => s.value === q.status)?.label || q.status}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </Panel>

            {/* Next 7 days + payments */}
            <div className="space-y-5">
              <Panel title="Coming up" subtitle="Next 7 days">
                <div className="grid grid-cols-2 gap-3">
                  <Mini label="Follow-ups" value={fu.next7 ?? 0} to="/reports/followups?bucket=next7" />
                  <Mini label="Departures" value={ts.next7 ?? 0} to="/reports/starting?bucket=next7" />
                  <Mini label="Returns tomorrow" value={te.tomorrow ?? 0} to="/reports/ending?bucket=tomorrow" />
                  <Mini label="Returned (last 7d)" value={te.prev7 ?? 0} to="/reports/ending?bucket=prev7" />
                </div>
              </Panel>
              <Panel title="Pending payments" subtitle="Trips with money still due" to="/reports/live-due" bodyClass="divide-y divide-slate-100">
                <WorkRow icon={AlertCircle} tone="rose" label="On trip now" value={dueTxt(live.live)} to="/reports/live-due?bucket=live" alert={!!live.live?.count} />
                <WorkRow icon={PlaneTakeoff} tone="amber" label="Starting in 7 days" value={dueTxt(live.starts7)} to="/reports/live-due?bucket=starts7" />
                <WorkRow icon={PlaneLanding} tone="violet" label="Ended yesterday" value={dueTxt(live.endedYesterday)} to="/reports/live-due?bucket=endedYesterday" />
                <WorkRow icon={Wallet} tone="rose" label="Overdue instalments" sub={due.overdue?.count ? plural(due.overdue.count, 'instalment') : 'None'} value={dueTxt(due.overdue)} to="/accounting/payments?filter=overdue" alert={!!due.overdue?.count} />
                <WorkRow icon={Wallet} tone="green" label="Due this week" sub="Today and the next 6 days" value={dueTxt(due.week)} to="/accounting/payments?filter=upcoming" />
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
