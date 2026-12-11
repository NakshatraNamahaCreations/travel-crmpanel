import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { format, formatDistanceToNow } from 'date-fns';
import {
  ArrowRight, ChevronRight, Plus, IndianRupee, Inbox, FileText, Percent,
  PhoneCall, Wallet, PlaneTakeoff, PlaneLanding, AlertCircle, MapPin, CalendarDays,
} from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';
import { company } from '../config/company.js';
import { reportsApi } from '../api/reports.js';
import { queriesApi } from '../api/queries.js';
import { money } from '../lib/pricing.js';
import { tripNo } from '../lib/format.js';
import { cn } from '../lib/cn.js';
import PageBanner from '../components/ui/PageBanner.jsx';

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
  { value: 'in_progress', label: 'In Progress', bar: 'bg-gold-400' },
  { value: 'converted', label: 'Converted', bar: 'bg-emerald-500' },
  { value: 'on_trip', label: 'On Trip', bar: 'bg-violet-500' },
  { value: 'past', label: 'Past Trips', bar: 'bg-slate-400' },
  { value: 'canceled', label: 'Canceled', bar: 'bg-rose-400' },
  { value: 'dropped', label: 'Dropped', bar: 'bg-rose-300' },
];
const STATUS_PILL = {
  new_query: 'bg-blue-50 text-blue-700 ring-blue-200',
  in_progress: 'bg-amber-50 text-amber-700 ring-amber-200',
  converted: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  on_trip: 'bg-violet-50 text-violet-700 ring-violet-200',
  past: 'bg-slate-50 text-slate-600 ring-slate-200',
  canceled: 'bg-red-50 text-red-700 ring-red-200',
  dropped: 'bg-red-50 text-red-700 ring-red-200',
};

function Panel({ title, subtitle, to, linkLabel = 'View all', children, className, bodyClass }) {
  return (
    <section className={cn('card card-flush overflow-hidden', className)}>
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
        <div className="min-w-0">
          <h2 className="text-[14.5px] font-semibold text-slate-900">{title}</h2>
          {subtitle && <p className="text-[12px] text-slate-500">{subtitle}</p>}
        </div>
        {to && (
          <Link to={to} className="group flex shrink-0 items-center gap-1 text-[12.5px] font-semibold text-brand-600 hover:text-brand-700">
            {linkLabel} <ArrowRight size={14} className="transition group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>
      <div className={bodyClass ?? 'p-5'}>{children}</div>
    </section>
  );
}

function Kpi({ label, value, hint, to, icon: Icon, tone }) {
  return (
    <Link to={to} className="card card-interactive group relative overflow-hidden p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[12.5px] font-medium text-slate-500">{label}</p>
          <p className="mt-1.5 truncate text-[26px] font-bold leading-none tracking-tight tabular-nums text-slate-900">{value}</p>
          {hint && <p className="mt-2 text-[12px] text-slate-400">{hint}</p>}
        </div>
        <span className={cn('flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ring-1 ring-inset', TONES[tone])}>
          <Icon size={20} />
        </span>
      </div>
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

const PERIODS = [['today', 'Today'], ['week', 'This week'], ['month', 'This month']];

export default function DashboardPage() {
  const { user, organization, can } = useAuth();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const [period, setPeriod] = useState('month');

  const { data, isLoading } = useQuery({ queryKey: ['dashboard'], queryFn: () => reportsApi.dashboard(), refetchInterval: 60000 });
  const statsQ = useQuery({ queryKey: ['queries-stats'], queryFn: queriesApi.stats, refetchInterval: 30000 });
  const recentQ = useQuery({
    queryKey: ['dashboard-recent'],
    queryFn: () => queriesApi.list({ status: 'all', page: 1, limit: 6, sort: '-createdAt' }),
    refetchInterval: 30000,
  });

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
  const periodLabel = PERIODS.find(([k]) => k === period)?.[1].toLowerCase();

  const dueTxt = (b) => (b?.count ? money(b.amount) : '—');

  return (
    <div className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 lg:px-8">
      {/* Welcome banner */}
      <PageBanner
        title={`${greeting}, ${user?.name?.split(' ')[0] || ''}`}
        subtitle={
          <span>
            {format(new Date(), 'EEEE, d MMMM yyyy')} · {organization?.name || company.name}
            <span className="mx-2 text-gold-400">✦</span>
            {fu.today ? `${fu.today} follow-up${fu.today > 1 ? 's' : ''} due today` : 'No follow-ups due today'}
            {ts.today ? ` · ${ts.today} trip${ts.today > 1 ? 's' : ''} start today` : ''}
          </span>
        }
        right={
          <>
            <Link to="/trips" className="btn-secondary">View trips</Link>
            {can('trips.create') && <Link to="/trips/new" className="btn-primary"><Plus size={15} /> Add New Query</Link>}
          </>
        }
      />

      {isLoading ? (
        <div className="py-20 text-center text-slate-400">Loading dashboard…</div>
      ) : (
        <>
          {/* Sales numbers */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-slate-900">Sales overview</h2>
            <div className="flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
              {PERIODS.map(([k, label]) => (
                <button
                  key={k}
                  onClick={() => setPeriod(k)}
                  className={cn('rounded-md px-3 py-1 text-xs font-semibold transition', period === k ? 'bg-brand-800 text-gold-200' : 'text-slate-500 hover:text-slate-800')}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Kpi label="Revenue" hint={`Booked ${periodLabel}`} to="/sales-reports" value={money(sales.revenue || 0)} icon={IndianRupee} tone="green" />
            <Kpi label="New leads" hint={`Enquiries ${periodLabel}`} to="/sales-reports" value={sales.leads ?? 0} icon={Inbox} tone="brand" />
            <Kpi label="Quotes sent" hint={`Quotations ${periodLabel}`} to="/sales-reports" value={sales.quotes ?? 0} icon={FileText} tone="violet" />
            <Kpi label="Conversion" hint="Leads turned into bookings" to="/sales-reports" value={`${sales.conversionPct ?? 0}%`} icon={Percent} tone="amber" />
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
              <WorkRow icon={Wallet} tone="green" label="Payments due" sub={due.today?.count ? `${due.today.count} booking${due.today.count > 1 ? 's' : ''}` : 'Nothing to collect'} value={dueTxt(due.today)} to="/reports/due-incoming?bucket=today" />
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
                <WorkRow icon={Wallet} tone="green" label="Was due yesterday" value={dueTxt(due.yesterday)} to="/reports/due-incoming?bucket=yesterday" />
              </Panel>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
