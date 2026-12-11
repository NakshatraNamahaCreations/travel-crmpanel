import { ClientPaged } from '../../components/ui/Pagination.jsx';
import { useEffect, useState } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowLeft, Ban, CheckCircle2, CreditCard, Pencil, UserCheck, UserX } from 'lucide-react';
import { ownerApi } from '../../api/owner.js';
import Modal from '../../components/ui/Modal.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { SubscriptionBadge } from './CompaniesListPage.jsx';
import { ago } from '../../lib/ago.js';
import ModulePicker from '../../components/owner/ModulePicker.jsx';
import { SUBSCRIPTION_MODULES, MODULE_KEYS, resolveModules } from '../../config/modules.js';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const n = (v) => Number(v || 0).toLocaleString('en-IN');
const pct = (a, b) => (b ? `${Math.round((a / b) * 100)}%` : '—');
const label = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) || '—';

// Zeroed shape so the page still renders against an API that predates /stats.
const EMPTY_STATS = {
  users: { total: 0, active: 0 },
  queries: { total: 0, active: 0, converted: 0, lost: 0, quotedAmount: 0, bookedAmount: 0, profit: 0 },
  quotes: { total: 0 },
  bookings: { total: 0, confirmed: 0, onTrip: 0, completed: 0, cancelled: 0, totalAmount: 0, paidAmount: 0, balanceDue: 0 },
  payments: { inCount: 0, inAmount: 0, outCount: 0, outAmount: 0, net: 0 },
  installments: { incomingPending: 0, outgoingPending: 0, overdueCount: 0 },
  invoices: { count: 0, amount: 0, taxable: 0, tax: 0 },
  services: { hotels: 0, transport: 0, activities: 0, destinations: 0 },
};

// Same stat-tile contract as the platform Overview so the two pages read as one
// panel: label · value (proportional figures) · secondary line.
function Tile({ label: k, value, sub, meter }) {
  return (
    <div className="card flex h-full flex-col gap-2.5 p-4">
      <p className="text-[11px] font-semibold uppercase leading-snug tracking-[0.07em] text-slate-400">{k}</p>
      <p className="text-[27px] font-bold leading-none tracking-tight text-slate-900">{value}</p>
      {meter != null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-100">
          <div className="h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, Math.max(0, meter))}%` }} />
        </div>
      )}
      {sub && <p className="mt-auto text-[12px] leading-snug text-slate-500">{sub}</p>}
    </div>
  );
}

function Panel({ title, children }) {
  return (
    <div className="card card-flush">
      <div className="border-b border-slate-200 px-5 py-3">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      </div>
      <dl className="divide-y divide-slate-50 px-5 py-1">{children}</dl>
    </div>
  );
}

function Line({ label: k, value, tone }) {
  const cls = tone === 'amber' ? 'text-amber-600' : tone === 'red' ? 'text-red-600' : 'text-slate-900';
  return (
    <div className="flex items-baseline justify-between gap-3 py-2">
      <dt className="text-sm text-slate-500">{k}</dt>
      <dd className={`text-sm font-semibold tabular-nums ${cls}`}>{value}</dd>
    </div>
  );
}

export default function CompanyDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { data, isLoading } = useQuery({ queryKey: ['owner-org', id], queryFn: () => ownerApi.getOrganization(id) });
  const { data: plans = [] } = useQuery({ queryKey: ['owner-plans'], queryFn: ownerApi.listPlans });

  const [renameOpen, setRenameOpen] = useState(false);
  const [name, setName] = useState('');
  const [payOpen, setPayOpen] = useState(false);
  // ?pay=1 (from the overview's overdue list) opens Record Payment straight away.
  const [params, setParams] = useSearchParams();
  useEffect(() => {
    if (params.get('pay') === '1' && data) {
      setPayOpen(true);
      setParams((p) => { p.delete('pay'); return p; }, { replace: true });
    }
  }, [params, data, setParams]);
  const [pay, setPay] = useState({ planId: '', months: '', amount: '', paidOn: '', notes: '', modules: null });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['owner-org', id] });
    qc.invalidateQueries({ queryKey: ['owner-orgs'] });
  };

  const updateMut = useMutation({
    mutationFn: (payload) => ownerApi.updateOrganization(id, payload),
    onSuccess: () => { toast.success('Company updated'); setRenameOpen(false); refresh(); },
    onError: (e) => toast.error(e.message),
  });

  // Module switches save immediately — the owner is toggling access, not
  // filling a form, so there is nothing to submit.
  const modulesMut = useMutation({
    mutationFn: (modules) => ownerApi.updateOrganization(id, { modules }),
    onSuccess: () => { toast.success('Module access updated'); refresh(); },
    onError: (e) => toast.error(e.message),
  });

  const userStatusMut = useMutation({
    mutationFn: ({ userId, isActive }) => ownerApi.setUserStatus(id, userId, isActive),
    onSuccess: (_, v) => { toast.success(v.isActive ? 'User enabled' : 'User disabled'); refresh(); },
    onError: (e) => toast.error(e.response?.data?.message || e.message),
  });

  const payMut = useMutation({
    mutationFn: () =>
      ownerApi.recordSubscription(id, {
        planId: pay.planId || undefined,
        months: pay.months ? Number(pay.months) : undefined,
        amount: pay.amount ? Number(pay.amount) : undefined,
        paidOn: pay.paidOn || undefined,
        notes: pay.notes || undefined,
        // null = untouched, so the server falls back to the plan's own modules.
        modules: pay.modules ?? undefined,
      }),
    onSuccess: () => {
      toast.success('Payment recorded — subscription extended');
      setPayOpen(false);
      setPay({ planId: '', months: '', amount: '', paidOn: '', notes: '', modules: null });
      refresh();
    },
    onError: (e) => toast.error(e.message),
  });

  if (isLoading) return <p className="py-10 text-center text-slate-400">Loading…</p>;
  if (!data) return <p className="py-10 text-center text-slate-400">Company not found.</p>;

  const { organization: org, users = [], subscriptionPayments = [], stats, recentQueries = [], recentBookings = [] } = data;
  const s = stats || EMPTY_STATS;

  const toggleActive = async () => {
    const suspending = org.isActive;
    const okay = await confirm({
      title: suspending ? 'Suspend this company?' : 'Reactivate this company?',
      message: suspending
        ? `All ${org.name} users will be locked out immediately until reactivated.`
        : `${org.name} users will be able to log in again.`,
      confirmLabel: suspending ? 'Suspend' : 'Reactivate',
      danger: suspending,
    });
    if (okay) updateMut.mutate({ isActive: !suspending });
  };

  const askUserStatus = async (u) => {
    const enabling = u.isActive === false;
    const okay = await confirm({
      title: enabling ? `Enable ${u.name}?` : `Disable ${u.name}?`,
      message: enabling
        ? `${u.name} (${u.email}) will be able to log in again.`
        : `${u.name} (${u.email}) will be locked out until enabled again.`,
      confirmLabel: enabling ? 'Enable' : 'Disable',
      danger: !enabling,
    });
    if (okay) userStatusMut.mutate({ userId: u._id, isActive: enabling });
  };

  const selectedPlan = plans.find((p) => p._id === pay.planId);
  const orgModuleList = resolveModules(org.modules);

  return (
    <div>
      <Link to="/owner/companies" className="mb-4 inline-flex items-center gap-1 text-sm text-slate-500 hover:text-slate-800">
        <ArrowLeft size={15} /> All companies
      </Link>

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-bold text-slate-900">{org.name}</h1>
        <SubscriptionBadge org={org} />
        <div className="ml-auto flex items-center gap-2">
          <button
            className="flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            onClick={() => { setName(org.name); setRenameOpen(true); }}
          >
            <Pencil size={14} /> Rename
          </button>
          <button
            className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium ${
              org.isActive
                ? 'border border-red-200 text-red-600 hover:bg-red-50'
                : 'border border-emerald-200 text-emerald-600 hover:bg-emerald-50'
            }`}
            onClick={toggleActive}
          >
            {org.isActive ? <><Ban size={14} /> Suspend</> : <><CheckCircle2 size={14} /> Reactivate</>}
          </button>
        </div>
      </div>

      {/* Headline numbers */}
      <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Tile label="Users" value={n(s.users.total)} sub={`${s.users.active} active`} />
        <Tile label="Trip queries" value={n(s.queries.total)} sub={`${n(s.queries.active)} open · ${pct(s.queries.converted, s.queries.total)} win rate`} />
        <Tile label="Quotes" value={n(s.quotes.total)} sub="built for this client" />
        <Tile label="Bookings" value={n(s.bookings.total)} sub={`${s.bookings.onTrip} on trip · ${s.bookings.completed} completed`} />
        <Tile label="Booked value" value={inr(s.bookings.totalAmount)} sub={`across ${n(s.bookings.total)} bookings`} />
        <Tile
          label="Collected" value={inr(s.bookings.paidAmount)}
          meter={s.bookings.totalAmount ? Math.round((s.bookings.paidAmount / s.bookings.totalAmount) * 100) : 0}
          sub={`${pct(s.bookings.paidAmount, s.bookings.totalAmount)} of booked · ${inr(s.bookings.balanceDue)} due`}
        />
      </div>

      {/* Full breakdown */}
      <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-3">
        <Panel title="Trip Pipeline">
          <Line label="Total queries" value={n(s.queries.total)} />
          <Line label="Open / in progress" value={n(s.queries.active)} />
          <Line label="Converted" value={n(s.queries.converted)} />
          <Line label="Lost / dropped" value={n(s.queries.lost)} />
          <Line label="Conversion rate" value={pct(s.queries.converted, s.queries.total)} />
          <Line label="Quoted value" value={inr(s.queries.quotedAmount)} />
          <Line label="Booked value" value={inr(s.queries.bookedAmount)} />
          <Line label="Recorded profit" value={inr(s.queries.profit)} />
        </Panel>

        <Panel title="Money">
          <Line label="Booking value" value={inr(s.bookings.totalAmount)} />
          <Line label="Collected from customers" value={inr(s.bookings.paidAmount)} />
          <Line label="Balance due" value={inr(s.bookings.balanceDue)} tone={s.bookings.balanceDue ? 'amber' : null} />
          <Line label="Customer payments logged" value={`${n(s.payments.inCount)} · ${inr(s.payments.inAmount)}`} />
          <Line label="Supplier payments" value={`${n(s.payments.outCount)} · ${inr(s.payments.outAmount)}`} />
          <Line label="Net cash" value={inr(s.payments.net)} />
          <Line label="Pending instalments (in)" value={inr(s.installments.incomingPending)} />
          <Line label="Pending instalments (out)" value={inr(s.installments.outgoingPending)} />
          <Line label="Overdue instalments" value={n(s.installments.overdueCount)} tone={s.installments.overdueCount ? 'red' : null} />
        </Panel>

        <Panel title="Inventory & Documents">
          <Line label="Hotels" value={n(s.services.hotels)} />
          <Line label="Transport services" value={n(s.services.transport)} />
          <Line label="Activities" value={n(s.services.activities)} />
          <Line label="Destinations" value={n(s.services.destinations)} />
          <Line label="GST invoices" value={n(s.invoices.count)} />
          <Line label="Invoice value" value={inr(s.invoices.amount)} />
          <Line label="GST collected" value={inr(s.invoices.tax)} />
          <Line label="Bookings completed" value={n(s.bookings.completed)} />
          <Line label="Bookings cancelled" value={n(s.bookings.cancelled)} />
        </Panel>
      </div>

      {/* Recent activity */}
      <div className="mb-6 grid grid-cols-1 gap-3 lg:grid-cols-2">
        <div className="card card-flush rt-wrap">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="font-semibold text-slate-900">Latest Queries</h2>
          </div>
          <ClientPaged rows={recentQueries}>{(pageRows) => (
          <table className="rt w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-2.5">Query</th>
                <th className="px-5 py-2.5">Guest</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Quoted</th>
                <th className="px-5 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody>
              {!recentQueries.length && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No queries yet.</td></tr>
              )}
              {pageRows.map((q) => (
                <tr key={q._id} className="border-b border-slate-50 last:border-0">
                  <td data-card="title" className="px-5 py-2.5 font-medium text-slate-900">#{q.queryNumber ?? '—'}</td>
                  <td data-th="Guest" className="px-5 py-2.5 text-slate-600">{q.guest?.name || '—'}</td>
                  <td data-th="Status" className="px-5 py-2.5">{label(q.status)}</td>
                  <td data-th="Quoted" className="px-5 py-2.5 text-right tabular-nums">{inr(q.quotedAmount)}</td>
                  <td data-th="Created" className="px-5 py-2.5 text-slate-500">{fmtDate(q.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}</ClientPaged>
        </div>

        <div className="card card-flush rt-wrap">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="font-semibold text-slate-900">Latest Bookings</h2>
          </div>
          <ClientPaged rows={recentBookings}>{(pageRows) => (
          <table className="rt w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
                <th className="px-5 py-2.5">Booking</th>
                <th className="px-5 py-2.5">Guest</th>
                <th className="px-5 py-2.5">Status</th>
                <th className="px-5 py-2.5 text-right">Value</th>
                <th className="px-5 py-2.5 text-right">Paid</th>
              </tr>
            </thead>
            <tbody>
              {!recentBookings.length && (
                <tr><td colSpan={5} className="px-5 py-6 text-center text-slate-400">No bookings yet.</td></tr>
              )}
              {pageRows.map((b) => (
                <tr key={b._id} className="border-b border-slate-50 last:border-0">
                  <td data-card="title" className="px-5 py-2.5 font-medium text-slate-900">#{b.bookingNumber ?? '—'}</td>
                  <td data-th="Guest" className="px-5 py-2.5 text-slate-600">{b.guest?.name || b.title || '—'}</td>
                  <td data-th="Status" className="px-5 py-2.5">{label(b.status)}</td>
                  <td data-th="Value" className="px-5 py-2.5 text-right tabular-nums">{inr(b.totalAmount)}</td>
                  <td data-th="Paid" className="px-5 py-2.5 text-right tabular-nums">{inr(b.paidAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          )}</ClientPaged>
        </div>
      </div>

      {/* Subscription */}
      <div className="card card-flush mb-6">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-semibold text-slate-900">Subscription</h2>
          <button className="btn-primary flex items-center gap-1.5 text-sm" onClick={() => setPayOpen(true)}>
            <CreditCard size={15} /> Record Payment
          </button>
        </div>
        <div className="grid grid-cols-2 gap-4 px-5 py-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Plan</p>
            <p className="mt-0.5 font-medium text-slate-900">{org.subscription?.planName || 'No plan'}</p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Expires</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {org.subscription?.expiresAt ? fmtDate(org.subscription.expiresAt) : 'Never'}
            </p>
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">Billed to date</p>
            <p className="mt-0.5 font-medium text-slate-900">
              {inr(subscriptionPayments.reduce((a, p) => a + (Number(p.amount) || 0), 0))}
              <span className="ml-1.5 text-xs font-normal text-slate-400">
                {subscriptionPayments.length} payment{subscriptionPayments.length === 1 ? '' : 's'}
              </span>
            </p>
          </div>
        </div>
        {subscriptionPayments.length > 0 && (
          <div className="border-t border-slate-100 px-5 py-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-400">Payment History</p>
            <ClientPaged rows={subscriptionPayments}>{(pageRows) => (
            <table className="rt w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-slate-400">
                  <th className="py-1.5 pr-4">Date</th>
                  <th className="py-1.5 pr-4">Plan</th>
                  <th className="py-1.5 pr-4">Months</th>
                  <th className="py-1.5 pr-4">Amount</th>
                  <th className="py-1.5">Notes</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((p) => (
                  <tr key={p._id} className="border-t border-slate-100">
                    <td data-card="title" className="py-2 pr-4">{fmtDate(p.paidOn)}</td>
                    <td data-th="Plan" className="py-2 pr-4">{p.planName || p.plan?.name || '—'}</td>
                    <td data-th="Months" className="py-2 pr-4">{p.months}</td>
                    <td data-th="Amount" className="py-2 pr-4 font-medium">{inr(p.amount)}</td>
                    <td data-th="Notes" className="py-2 text-slate-500">{p.notes || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}</ClientPaged>
          </div>
        )}
      </div>

      {/* Module access — manual, company-wise switches. Independent of the
          subscription: an expired plan does not switch anything off by itself,
          the owner decides here. */}
      <div className="card card-flush mb-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="font-semibold text-slate-900">Module Access</h2>
            <p className="text-xs text-slate-500">
              Switch parts of the CRM on or off for this company. Takes effect on their next request.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              disabled={modulesMut.isPending || orgModuleList.length === MODULE_KEYS.length}
              onClick={() => modulesMut.mutate([...MODULE_KEYS])}
            >
              Enable all
            </button>
            <button
              className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
              disabled={modulesMut.isPending || orgModuleList.length === 0}
              onClick={async () => {
                const okay = await confirm({
                  title: 'Disable every module?',
                  message: `${org.name} will keep their login and data, but Trips, Bookings, Accounting, Tasks and Services all disappear from their app until you switch something back on.`,
                  confirmLabel: 'Disable all',
                  danger: true,
                });
                if (okay) modulesMut.mutate([]);
              }}
            >
              Disable all
            </button>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-x-6 px-5 py-2 sm:grid-cols-2">
          {SUBSCRIPTION_MODULES.map((m) => {
            const on = orgModuleList.includes(m.key);
            return (
              <div key={m.key} className="flex items-center justify-between gap-3 border-b border-slate-50 py-2.5 last:border-0">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-800">{m.label}</p>
                  <p className="text-[11px] leading-tight text-slate-500">{m.description}</p>
                </div>
                <button
                  role="switch"
                  aria-checked={on}
                  aria-label={`${m.label} access`}
                  disabled={modulesMut.isPending}
                  onClick={() =>
                    modulesMut.mutate(
                      on ? orgModuleList.filter((k) => k !== m.key) : MODULE_KEYS.filter((k) => orgModuleList.includes(k) || k === m.key)
                    )
                  }
                  className={`relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50 ${on ? 'bg-emerald-500' : 'bg-slate-300'}`}
                >
                  <span
                    className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-all ${on ? 'left-[18px]' : 'left-0.5'}`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Users */}
      <div className="card card-flush rt-wrap">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="font-semibold text-slate-900">Users ({users.length})</h2>
        </div>
        <ClientPaged rows={users}>{(pageRows) => (
        <table className="rt w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
              <th className="px-5 py-2.5">Name</th>
              <th className="px-5 py-2.5">Email</th>
              <th className="px-5 py-2.5">Role</th>
              <th className="px-5 py-2.5">Last Login</th>
              <th className="px-5 py-2.5">Status</th>
              <th className="px-5 py-2.5" />
            </tr>
          </thead>
          <tbody>
            {pageRows.map((u) => (
              <tr key={u._id} className="border-b border-slate-50 last:border-0">
                <td data-card="title" className="px-5 py-2.5 font-medium text-slate-900">{u.name}</td>
                <td data-th="Email" className="px-5 py-2.5 text-slate-600">{u.email}</td>
                <td data-th="Role" className="px-5 py-2.5 capitalize">{u.role}</td>
                <td data-th="Last Login" className="px-5 py-2.5 text-slate-500">
                  {(() => {
                    const seen = [u.lastSeenAt, u.lastLoginAt].filter(Boolean).map((d) => new Date(d).getTime());
                    const last = seen.length ? Math.max(...seen) : null;
                    if (last && Date.now() - last < 10 * 60 * 1000) {
                      return (
                        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
                          <span className="h-2 w-2 rounded-full bg-emerald-500" /> Online now
                        </span>
                      );
                    }
                    return last ? <span title={new Date(last).toLocaleString('en-IN')}>{ago(last)}</span> : 'Never';
                  })()}
                </td>
                <td data-th="Status" className="px-5 py-2.5">
                  <span className={`rounded px-2 py-0.5 text-xs font-medium ${u.isActive === false ? 'bg-red-50 text-red-600' : 'bg-emerald-50 text-emerald-700'}`}>
                    {u.isActive === false ? 'Disabled' : 'Active'}
                  </span>
                </td>
                <td className="px-5 py-2.5 text-right">
                  <button
                    type="button"
                    disabled={userStatusMut.isPending}
                    onClick={() => askUserStatus(u)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold ${u.isActive === false ? 'border-emerald-200 text-emerald-700 hover:bg-emerald-50' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
                  >
                    {u.isActive === false ? <><UserCheck size={13} /> Enable</> : <><UserX size={13} /> Disable</>}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        )}</ClientPaged>
      </div>

      {/* Rename modal */}
      <Modal open={renameOpen} onClose={() => setRenameOpen(false)} title="Rename Company">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); updateMut.mutate({ name }); }}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} required />
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50" onClick={() => setRenameOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={updateMut.isPending}>Save</button>
          </div>
        </form>
      </Modal>

      {/* Record payment modal */}
      <Modal open={payOpen} onClose={() => setPayOpen(false)} title="Record Subscription Payment">
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); payMut.mutate(); }}>
          <div>
            <label className="label">Plan</label>
            <select
              className="input"
              value={pay.planId}
              onChange={(e) => {
                const planId = e.target.value;
                const chosen = plans.find((pl) => pl._id === planId);
                setPay((f) => ({ ...f, planId, modules: chosen ? resolveModules(chosen.modules) : null }));
              }}
            >
              <option value="">Keep current plan</option>
              {plans.filter((p) => p.isActive).map((p) => (
                <option key={p._id} value={p._id}>{p.name} — ₹{p.price} / {p.durationMonths} mo</option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Months</label>
              <input
                className="input" type="number" min="1"
                placeholder={selectedPlan ? String(selectedPlan.durationMonths) : '1'}
                value={pay.months}
                onChange={(e) => setPay((f) => ({ ...f, months: e.target.value }))}
              />
            </div>
            <div>
              <label className="label">Amount (₹)</label>
              <input
                className="input" type="number" min="0"
                placeholder={selectedPlan ? String(selectedPlan.price) : '0'}
                value={pay.amount}
                onChange={(e) => setPay((f) => ({ ...f, amount: e.target.value }))}
              />
            </div>
          </div>
          <div>
            <label className="label">Paid On</label>
            <input className="input" type="date" value={pay.paidOn} onChange={(e) => setPay((f) => ({ ...f, paidOn: e.target.value }))} />
          </div>
          <ModulePicker
            value={pay.modules ?? (selectedPlan ? selectedPlan.modules : org.modules)}
            onChange={(modules) => setPay((f) => ({ ...f, modules }))}
            hint="Defaults to the selected plan’s modules. Adjust to sell this company a different mix."
          />
          <div>
            <label className="label">Notes (UTR / reference)</label>
            <input className="input" value={pay.notes} onChange={(e) => setPay((f) => ({ ...f, notes: e.target.value }))} placeholder="Bank transfer ref…" />
          </div>
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-500">
            The expiry extends from the current expiry date while the subscription is still active, or from today if it has lapsed.
          </p>
          <div className="flex justify-end gap-2">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50" onClick={() => setPayOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={payMut.isPending}>
              {payMut.isPending ? 'Saving…' : 'Record Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
