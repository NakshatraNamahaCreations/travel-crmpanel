import { ClientPaged } from '../../components/ui/Pagination.jsx';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2, Users, FileText, BriefcaseBusiness, Wallet, Receipt,
  Download, RefreshCw, Search, ChevronUp, ChevronDown, AlertCircle,
  AlarmClock, CheckCircle2, CreditCard, Mail, Phone, MessageCircle,
  Hotel, Bus, Store, BedDouble,
} from 'lucide-react';
import { ownerApi } from '../../api/owner.js';
import { ownerSuppliersApi } from '../../api/supplier.js';
import { StatusPill, inr as rupees } from '../../components/supplier/SupplierFields.jsx';
import { downloadCsv } from '../../lib/downloadCsv.js';
import { ago } from '../../lib/ago.js';
import { SubscriptionBadge } from './CompaniesListPage.jsx';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const n = (v) => Number(v || 0).toLocaleString('en-IN');
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
// Compact money for the stat tiles — ₹1.2 Cr / ₹3.4 L / ₹12,000.
const inrShort = (v) => {
  const x = Number(v || 0);
  if (Math.abs(x) >= 1e7) return `₹${(x / 1e7).toFixed(2)} Cr`;
  if (Math.abs(x) >= 1e5) return `₹${(x / 1e5).toFixed(2)} L`;
  return inr(x);
};
const ratio = (a, b) => (b ? Math.round((a / b) * 100) : 0);

// Login state for a company's row: a green dot while someone is using it right now.
function LoginCell({ c }) {
  const online = c.users?.onlineNow || 0;
  if (online) {
    return (
      <span className="inline-flex items-center gap-1.5 font-medium text-emerald-700">
        <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_3px] shadow-emerald-100" />
        Online{online > 1 ? ` · ${online}` : ''}
      </span>
    );
  }
  return <span className="text-slate-500" title={c.users?.lastSeenAt ? new Date(c.users.lastSeenAt).toLocaleString('en-IN') : ''}>{ago(c.users?.lastSeenAt)}</span>;
}

// Column sets — one themed table per view keeps every number readable instead
// of one 25-column horizontal scroll.
const VIEWS = [
  { key: 'pipeline', label: 'Pipeline' },
  { key: 'revenue', label: 'Revenue' },
  { key: 'inventory', label: 'Inventory & Plan' },
];

const COLUMNS = {
  pipeline: [
    { key: 'login', label: 'Last Login', get: (c) => (c.users?.onlineNow ? Date.now() + c.users.onlineNow : (c.users?.lastSeenAt ? new Date(c.users.lastSeenAt).getTime() : 0)), render: (c) => <LoginCell c={c} />, noTotal: true, text: true },
    { key: 'users', label: 'Users', get: (c) => c.users.total },
    { key: 'queries', label: 'Queries', get: (c) => c.queries.total },
    { key: 'activeQ', label: 'Active', get: (c) => c.queries.active },
    { key: 'converted', label: 'Converted', get: (c) => c.queries.converted },
    { key: 'lost', label: 'Lost', get: (c) => c.queries.lost },
    // Blank rather than a 0% meter when there is no pipeline to win from.
    { key: 'win', label: 'Win %', get: (c) => ratio(c.queries.converted, c.queries.total), meter: true, noTotal: true, blankWhen: (c) => !c.queries.total },
    { key: 'quotes', label: 'Quotes', get: (c) => c.quotes.total },
    { key: 'bookings', label: 'Bookings', get: (c) => c.bookings.total },
    { key: 'onTrip', label: 'On Trip', get: (c) => c.bookings.onTrip },
    { key: 'completed', label: 'Completed', get: (c) => c.bookings.completed },
    { key: 'cancelled', label: 'Cancelled', get: (c) => c.bookings.cancelled },
  ],
  revenue: [
    { key: 'booked', label: 'Booked Value', get: (c) => c.bookings.totalAmount, money: true },
    { key: 'collected', label: 'Collected', get: (c) => c.bookings.paidAmount, money: true },
    { key: 'due', label: 'Balance Due', get: (c) => c.bookings.balanceDue, money: true, tone: 'amber' },
    { key: 'supplier', label: 'Supplier Paid', get: (c) => c.payments.outAmount, money: true },
    { key: 'net', label: 'Net Cash', get: (c) => c.payments.net, money: true },
    { key: 'pendIn', label: 'Pending In', get: (c) => c.installments.incomingPending, money: true },
    { key: 'pendOut', label: 'Pending Out', get: (c) => c.installments.outgoingPending, money: true },
    { key: 'overdue', label: 'Overdue', get: (c) => c.installments.overdueCount, tone: 'red' },
    { key: 'invCount', label: 'Invoices', get: (c) => c.invoices.count },
    { key: 'invAmt', label: 'Invoice Value', get: (c) => c.invoices.amount, money: true },
    { key: 'gst', label: 'GST', get: (c) => c.invoices.tax, money: true },
  ],
  inventory: [
    { key: 'hotels', label: 'Hotels', get: (c) => c.services.hotels },
    { key: 'transport', label: 'Transport', get: (c) => c.services.transport },
    { key: 'activities', label: 'Activities', get: (c) => c.services.activities },
    { key: 'destinations', label: 'Destinations', get: (c) => c.services.destinations },
    { key: 'activeUsers', label: 'Active Users', get: (c) => c.users.active },
    { key: 'plan', label: 'Plan', get: (c) => c.subscription?.planName || '', render: (c) => c.subscription?.planName || '—', noTotal: true, text: true },
    { key: 'expires', label: 'Expires', get: (c) => (c.subscription?.expiresAt ? new Date(c.subscription.expiresAt).getTime() : 0), render: (c) => (c.subscription?.expiresAt ? fmtDate(c.subscription.expiresAt) : 'Never'), noTotal: true, text: true },
    { key: 'subPaid', label: 'Subscription Paid', get: (c) => c.subscription.paidTotal, money: true },
    { key: 'lastSeen', label: 'Last Activity', get: (c) => (c.lastActivityAt ? new Date(c.lastActivityAt).getTime() : 0), render: (c) => (c.lastActivityAt ? fmtDate(c.lastActivityAt) : '—'), noTotal: true, text: true },
  ],
};

// Everything, flattened — the CSV is never a subset of what the owner can see.
const csvRows = (companies) => {
  const head = [
    'Company', 'Status', 'Plan', 'Expires', 'Created',
    'Users', 'Active Users', 'Queries', 'Active Queries', 'Converted', 'Lost', 'Win %',
    'Quotes', 'Bookings', 'Confirmed', 'On Trip', 'Completed', 'Cancelled',
    'Booked Value', 'Collected', 'Balance Due', 'Customer Payments', 'Supplier Paid', 'Net Cash',
    'Pending In', 'Pending Out', 'Overdue Installments',
    'Invoices', 'Invoice Value', 'GST', 'Hotels', 'Transport', 'Activities', 'Destinations',
    'Subscription Paid', 'Last Activity', 'Last Login', 'Online Now',
  ];
  const body = companies.map((c) => [
    c.name,
    !c.isActive ? 'Suspended' : c.subscriptionStatus,
    c.subscription?.planName || '',
    c.subscription?.expiresAt ? fmtDate(c.subscription.expiresAt) : 'Never',
    fmtDate(c.createdAt),
    c.users.total, c.users.active, c.queries.total, c.queries.active, c.queries.converted, c.queries.lost,
    `${ratio(c.queries.converted, c.queries.total)}%`,
    c.quotes.total, c.bookings.total, c.bookings.confirmed, c.bookings.onTrip, c.bookings.completed, c.bookings.cancelled,
    c.bookings.totalAmount, c.bookings.paidAmount, c.bookings.balanceDue,
    c.payments.inAmount, c.payments.outAmount, c.payments.net,
    c.installments.incomingPending, c.installments.outgoingPending, c.installments.overdueCount,
    c.invoices.count, c.invoices.amount, c.invoices.tax,
    c.services.hotels, c.services.transport, c.services.activities, c.services.destinations,
    c.subscription.paidTotal,
    c.lastActivityAt ? fmtDate(c.lastActivityAt) : '',
    c.users.lastSeenAt ? new Date(c.users.lastSeenAt).toLocaleString('en-IN') : 'Never',
    c.users.onlineNow || 0,
  ]);
  return [head, ...body];
};

/* ---------- Pieces ---------- */

// Stat tile: label · value (proportional figures — tabular is for table columns
// only) · optional same-ramp meter · optional secondary line.
function Tile({ icon: Icon, label, value, sub, meter }) {
  return (
    <div className="card flex h-full flex-col gap-2.5 p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-[11px] font-semibold uppercase leading-snug tracking-[0.07em] text-slate-400">{label}</p>
        <Icon size={15} className="mt-px shrink-0 text-slate-300" />
      </div>
      <p className="text-[27px] font-bold leading-none tracking-tight text-slate-900">{value}</p>
      {meter != null && (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-brand-100" title={`${meter}%`}>
          <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.min(100, Math.max(0, meter))}%` }} />
        </div>
      )}
      {sub && <p className="mt-auto text-[12px] leading-snug text-slate-500">{sub}</p>}
    </div>
  );
}

// Win-rate meter inside a dense cell — track and fill from the same ramp.
function WinMeter({ value }) {
  return (
    <span className="flex items-center justify-end gap-2">
      <span className="hidden h-1.5 w-11 overflow-hidden rounded-full bg-brand-100 lg:block">
        <span className="block h-full rounded-full bg-brand-500" style={{ width: `${Math.min(100, value)}%` }} />
      </span>
      <span className="tabular-nums">{value}%</span>
    </span>
  );
}

function SortIcon({ active, dir }) {
  if (!active) return <ChevronDown size={12} className="text-slate-300 opacity-0 transition group-hover/th:opacity-100" />;
  return dir === 'asc'
    ? <ChevronUp size={12} className="text-brand-600" />
    : <ChevronDown size={12} className="text-brand-600" />;
}

/* ---------- Overdue subscriptions ---------- */

const waLink = (phone) => {
  const d = String(phone || '').replace(/\D/g, '');
  if (!d) return '';
  return `https://wa.me/${d.length === 10 ? `91${d}` : d}`;
};

// Companies that have not renewed: overdue first (most days late on top), then those whose
// renewal falls due inside the reminder window. Suspended companies are left out.
function OverduePanel({ companies, totals }) {
  const overdue = companies
    .filter((c) => c.isActive && c.subscriptionStatus === 'expired')
    .sort((a, b) => (b.billing?.daysOverdue || 0) - (a.billing?.daysOverdue || 0));
  const dueSoon = companies
    .filter((c) => c.isActive && c.subscriptionStatus === 'expiring')
    .sort((a, b) => (a.billing?.daysLeft ?? 0) - (b.billing?.daysLeft ?? 0));
  const [tab, setTab] = useState(overdue.length ? 'overdue' : 'soon');

  if (!overdue.length && !dueSoon.length) {
    return (
      <div className="card mb-6 flex items-center gap-2.5 px-5 py-3.5 text-[13px] text-emerald-700">
        <CheckCircle2 size={17} className="shrink-0" />
        <span><b>All subscriptions are paid up.</b> No company is overdue or due for renewal in the next {totals.reminderDays || 30} days.</span>
      </div>
    );
  }

  const list = tab === 'overdue' ? overdue : dueSoon;
  const tabBtn = (key, label, count, amount, tone) => (
    <button
      type="button"
      onClick={() => setTab(key)}
      className={`flex flex-1 items-center gap-3 rounded-xl border px-4 py-3 text-left transition sm:flex-none sm:min-w-[250px] ${
        tab === key
          ? tone === 'red' ? 'border-red-300 bg-red-50 ring-1 ring-red-200' : 'border-amber-300 bg-amber-50 ring-1 ring-amber-200'
          : 'border-slate-200 bg-white hover:bg-slate-50'
      }`}
    >
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${tone === 'red' ? 'bg-red-100 text-red-600' : 'bg-amber-100 text-amber-600'}`}>
        {tone === 'red' ? <AlertCircle size={18} /> : <AlarmClock size={18} />}
      </span>
      <span>
        <span className="block text-[11px] font-semibold uppercase tracking-[0.07em] text-slate-500">{label}</span>
        <span className={`block text-[19px] font-bold leading-tight ${tone === 'red' ? 'text-red-700' : 'text-amber-700'}`}>
          {count} {count === 1 ? 'company' : 'companies'}
          {amount > 0 && <span className="ml-2 text-[13px] font-semibold text-slate-600">· {inr(amount)}</span>}
        </span>
      </span>
    </button>
  );

  return (
    <div className="card card-flush mb-6 overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
        <div>
          <h2 className="font-semibold text-slate-900">Subscription payments</h2>
          <p className="text-[12px] text-slate-500">Companies that have not renewed on time. Amount due is one renewal of their current plan.</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 px-5 pt-4">
        {tabBtn('overdue', 'Overdue', overdue.length, totals.overdueAmount, 'red')}
        {tabBtn('soon', `Due in next ${totals.reminderDays || 30} days`, dueSoon.length, totals.dueSoonAmount, 'amber')}
      </div>
      <div className="overflow-x-auto rt-wrap px-5 pb-4 pt-3">
        {!list.length ? (
          <p className="py-6 text-center text-[13px] text-slate-400">
            {tab === 'overdue' ? 'No company is overdue right now.' : 'No renewals due in this period.'}
          </p>
        ) : (
          <ClientPaged rows={list}>{(pageRows) => (
          <table className="rt w-full border-collapse text-[13px]">
            <thead>
              <tr className="border-b border-slate-200 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                <th className="py-2 pr-3">Company</th>
                <th className="px-3 py-2">Plan</th>
                <th className="px-3 py-2">{tab === 'overdue' ? 'Expired on' : 'Expires on'}</th>
                <th className="px-3 py-2 text-right">{tab === 'overdue' ? 'Overdue by' : 'Days left'}</th>
                <th className="px-3 py-2 text-right">Amount due</th>
                <th className="px-3 py-2">Last paid</th>
                <th className="px-3 py-2">Contact</th>
                <th className="py-2 pl-3 text-right" />
              </tr>
            </thead>
            <tbody>
              {pageRows.map((c) => {
                const b = c.billing || {};
                const late = b.daysOverdue || 0;
                return (
                  <tr key={c._id} className="border-b border-slate-100 last:border-0">
                    <td data-card="title" className="py-2.5 pr-3">
                      <Link to={`/owner/companies/${c._id}`} className="font-semibold text-slate-900 hover:text-brand-700">{c.name}</Link>
                    </td>
                    <td data-th="Plan" className="px-3 py-2.5 text-slate-700">{c.subscription?.planName || '—'}</td>
                    <td data-th={tab === 'overdue' ? 'Expired on' : 'Expires on'} className="px-3 py-2.5 tabular-nums text-slate-700">{fmtDate(b.expiresAt || c.subscription?.expiresAt)}</td>
                    <td data-th={tab === 'overdue' ? 'Overdue by' : 'Days left'} className="px-3 py-2.5 text-right">
                      {tab === 'overdue' ? (
                        <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold tabular-nums ${late > 30 ? 'bg-red-600 text-white' : 'bg-red-100 text-red-700'}`}>
                          {late} day{late === 1 ? '' : 's'}
                        </span>
                      ) : (
                        <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold tabular-nums text-amber-700">
                          {b.daysLeft ?? '—'} day{b.daysLeft === 1 ? '' : 's'}
                        </span>
                      )}
                    </td>
                    <td data-th="Amount due" className="px-3 py-2.5 text-right font-semibold tabular-nums text-slate-900">{b.amountDue ? inr(b.amountDue) : '—'}</td>
                    <td data-th="Last paid" className="px-3 py-2.5 tabular-nums text-slate-600">
                      {c.subscription?.lastPaidOn ? fmtDate(c.subscription.lastPaidOn) : 'Never'}
                    </td>
                    <td data-th="Contact" className="px-3 py-2.5">
                      {b.contact ? (
                        <div className="flex items-center gap-2">
                          <span className="max-w-[140px] truncate text-slate-700" title={b.contact.email}>{b.contact.name || b.contact.email}</span>
                          {b.contact.phone && <a href={`tel:${b.contact.phone}`} className="text-slate-400 hover:text-brand-600" title={`Call ${b.contact.phone}`}><Phone size={14} /></a>}
                          {b.contact.phone && <a href={waLink(b.contact.phone)} target="_blank" rel="noreferrer" className="text-slate-400 hover:text-green-600" title="WhatsApp"><MessageCircle size={14} /></a>}
                          {b.contact.email && <a href={`mailto:${b.contact.email}?subject=${encodeURIComponent(`Subscription renewal — ${c.name}`)}`} className="text-slate-400 hover:text-brand-600" title={`Email ${b.contact.email}`}><Mail size={14} /></a>}
                        </div>
                      ) : <span className="text-slate-400">—</span>}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <Link to={`/owner/companies/${c._id}?pay=1`} className="btn-secondary whitespace-nowrap !px-2.5 !py-1 text-[12px]">
                        <CreditCard size={13} /> Record payment
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          )}</ClientPaged>
        )}
      </div>
    </div>
  );
}

/* ---------- Page ---------- */

// Which companies are using the CRM: online now first, then by most recent login.
function LoginsPanel({ companies, totals }) {
  const [showAll, setShowAll] = useState(false);
  const sorted = [...companies].sort((a, b) =>
    (b.users?.onlineNow || 0) - (a.users?.onlineNow || 0)
    || new Date(b.users?.lastSeenAt || 0) - new Date(a.users?.lastSeenAt || 0));
  const list = showAll ? sorted : sorted.slice(0, 8);
  const never = companies.filter((c) => !c.users?.lastSeenAt).length;
  return (
    <div className="card mb-6 p-0">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-slate-100 px-4 py-3">
        <h2 className="text-[14px] font-semibold text-slate-900">Company logins</h2>
        <span className="inline-flex items-center gap-1.5 text-[12.5px] text-emerald-700">
          <span className="h-2 w-2 rounded-full bg-emerald-500" />
          {n(totals.onlineCompanies || 0)} online now · {n(totals.onlineUsers || 0)} user{totals.onlineUsers === 1 ? '' : 's'}
        </span>
        {never > 0 && <span className="text-[12.5px] text-slate-500">{never} never logged in</span>}
        <span className="ml-auto text-[11.5px] text-slate-400">Online = used the CRM in the last {totals.onlineWindowMin || 10} min</span>
      </div>
      {companies.length === 0 ? (
        <p className="px-4 py-6 text-center text-[13px] text-slate-500">No companies yet.</p>
      ) : (
        <ul className="divide-y divide-slate-50">
          {list.map((c) => (
            <li key={c._id} className="flex items-center gap-3 px-4 py-2.5 text-[13px]">
              <Link to={`/owner/companies/${c._id}`} className="min-w-0 flex-1 truncate font-medium text-slate-900 hover:text-brand-700">{c.name}</Link>
              <span className="hidden text-[12px] text-slate-400 sm:inline">{n(c.users?.total)} user{c.users?.total === 1 ? '' : 's'}</span>
              <span className="w-32 text-right"><LoginCell c={c} /></span>
            </li>
          ))}
        </ul>
      )}
      {sorted.length > 8 && (
        <button className="w-full border-t border-slate-100 py-2 text-[12.5px] font-medium text-brand-700 hover:bg-slate-50" onClick={() => setShowAll((v) => !v)}>
          {showAll ? 'Show fewer' : `Show all ${sorted.length} companies`}
        </button>
      )}
    </div>
  );
}

// Supplier Marketplace at a glance: suppliers waiting, and the latest hotels and vehicles
// they added. Loads on its own so a marketplace hiccup never hides the platform overview.
function MarketplacePanel() {
  const hotels = useQuery({ queryKey: ['owner-listings', 'hotel', 'overview'], queryFn: () => ownerSuppliersApi.listings({ kind: 'hotel', limit: 5 }), retry: false });
  const vehicles = useQuery({ queryKey: ['owner-listings', 'vehicle', 'overview'], queryFn: () => ownerSuppliersApi.listings({ kind: 'vehicle', limit: 5 }), retry: false });
  const suppliers = useQuery({ queryKey: ['owner-suppliers', 'overview'], queryFn: () => ownerSuppliersApi.list({ status: 'pending', limit: 1 }), retry: false });
  if (hotels.error && vehicles.error) return null;
  const sum = hotels.data?.summary || vehicles.data?.summary;
  const counts = suppliers.data?.counts || {};
  const minPrice = (rooms = []) => {
    const p = rooms.map((r) => r.basePrice).filter((x) => x != null);
    return p.length ? Math.min(...p) : null;
  };

  const List = ({ title, icon: Icon, rows, kind, empty }) => (
    <div className="card card-flush overflow-hidden">
      <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
        <h3 className="flex items-center gap-2 text-[14px] font-semibold text-slate-900"><Icon size={15} className="text-slate-400" /> {title}</h3>
        <Link to={kind === 'vehicle' ? '/owner/marketplace?kind=vehicle' : '/owner/marketplace'} className="link text-[13px]">View all</Link>
      </div>
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-center text-[13px] text-slate-500">{empty}</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {rows.map((r) => (
            <li key={r._id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-[13px]">
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">
                  {kind === 'vehicle' ? `${r.model} · ${r.registrationNumber}` : r.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {kind === 'vehicle'
                    ? [r.baseCity, `${r.seats} seats`, r.pricing?.perDay != null ? `${rupees(r.pricing.perDay)}/day` : null].filter(Boolean).join(' · ')
                    : [r.city, `${r.rooms?.length || 0} room types`, minPrice(r.rooms) != null ? `from ${rupees(minPrice(r.rooms))}` : null].filter(Boolean).join(' · ')}
                  {r.supplier?.businessName ? ` · ${r.supplier.businessName}` : ''}
                </p>
              </div>
              <StatusPill status={r.status} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );

  return (
    <div className="mb-6">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-[15px] font-semibold text-slate-900">Supplier Marketplace</h2>
        <Link to="/owner/suppliers" className="link text-[13px]">Manage suppliers</Link>
      </div>
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Tile icon={Store} label="Suppliers" value={n(counts.all || 0)}
          sub={counts.pending ? `${counts.pending} waiting for your approval` : `${counts.approved || 0} approved`} />
        <Tile icon={Hotel} label="Hotels" value={n(sum?.hotels?.total || 0)}
          sub={`${sum?.hotels?.active || 0} live · ${sum?.hotels?.draft || 0} draft · ${sum?.hotels?.inactive || 0} hidden`} />
        <Tile icon={BedDouble} label="Rooms" value={n(sum?.rooms || 0)} sub={`${sum?.roomTypes || 0} room types`} />
        <Tile icon={Bus} label="Vehicles" value={n(sum?.vehicles?.total || 0)}
          sub={`${sum?.vehicles?.active || 0} live · ${sum?.vehicles?.draft || 0} draft · ${sum?.vehicles?.inactive || 0} hidden`} />
      </div>
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <List title="Latest hotels" icon={Hotel} kind="hotel" rows={hotels.data?.listings || []} empty="No hotels added yet." />
        <List title="Latest vehicles" icon={Bus} kind="vehicle" rows={vehicles.data?.listings || []} empty="No vehicles added yet." />
      </div>
    </div>
  );
}

export default function OverviewPage() {
  const { data, error, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['owner-overview'],
    queryFn: ownerApi.getOverview,
    retry: false,
    // Keeps the Online / Last login figures current while the dashboard stays open.
    refetchInterval: 60000,
  });
  const [view, setView] = useState('pipeline');
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState({ key: 'name', dir: 'asc' });

  const totals = data?.totals;
  const cols = COLUMNS[view];

  const rows = useMemo(() => {
    const list = (data?.companies || []).filter((c) =>
      c.name.toLowerCase().includes(search.trim().toLowerCase())
    );
    const col = cols.find((c) => c.key === sort.key);
    const value = (c) => (sort.key === 'name' ? c.name.toLowerCase() : col ? col.get(c) : 0);
    return [...list].sort((a, b) => {
      const [x, y] = [value(a), value(b)];
      const cmp = typeof x === 'string' ? x.localeCompare(y) : (x || 0) - (y || 0);
      return sort.dir === 'asc' ? cmp : -cmp;
    });
  }, [data, search, sort, cols]);

  const colTotal = (col) => rows.reduce((a, c) => a + (Number(col.get(c)) || 0), 0);
  const toggleSort = (k) =>
    setSort((s) => ({ key: k, dir: s.key === k && s.dir === 'desc' ? 'asc' : 'desc' }));

  // Shared cell padding so header, body and footer line up exactly.
  const cell = 'px-4 py-3';
  const stickyCol = 'md:sticky md:left-0 md:z-10 md:border-r md:border-slate-200';

  return (
    <div>
      {/* Page header */}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Platform Overview</h1>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-slate-500">
            <span>Client-wise usage and revenue across every tenant company</span>
            {data?.generatedAt && (
              <>
                <span className="text-slate-300">·</span>
                <span className="tabular-nums">as of {new Date(data.generatedAt).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button className="btn-secondary" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw size={14} className={isFetching ? 'animate-spin' : ''} /> Refresh
          </button>
          <button
            className="btn-secondary"
            onClick={() => downloadCsv(csvRows(rows), `platform-overview-${new Date().toISOString().slice(0, 10)}.csv`)}
            disabled={!rows.length}
          >
            <Download size={14} /> Export CSV
          </button>
        </div>
      </div>

      {isLoading && <p className="py-16 text-center text-sm text-slate-400">Loading platform data…</p>}

      {!isLoading && error && (
        <div className="card flex flex-col items-center gap-2 px-5 py-12 text-center">
          <AlertCircle size={22} className="text-red-500" />
          <p className="font-semibold text-slate-900">Couldn’t load the platform overview</p>
          <p className="max-w-md text-sm text-slate-500">{error.message}</p>
          <p className="max-w-md text-xs text-slate-400">
            If this says the owner can’t access tenant APIs, the API server is running an older
            build — restart it so <code className="rounded bg-slate-100 px-1">/api/owner/overview</code> is registered.
          </p>
          <button className="btn-primary mt-2" onClick={() => refetch()}>Try again</button>
        </div>
      )}

      {totals && (
        <>
          <OverduePanel companies={data.companies || []} totals={totals} />
          <LoginsPanel companies={data.companies || []} totals={totals} />

          {/* KPI row */}
          <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <Tile
              icon={Building2} label="Companies" value={n(totals.companies)}
              sub={[
                `${totals.activeCompanies} active`,
                totals.suspended ? `${totals.suspended} suspended` : null,
                totals.expired ? `${totals.expired} overdue` : null,
              ].filter(Boolean).join(' · ')}
            />
            <Tile
              icon={Users} label="Users" value={n(totals.users)}
              sub={totals.onlineUsers ? `${n(totals.onlineUsers)} online now in ${n(totals.onlineCompanies)} compan${totals.onlineCompanies === 1 ? 'y' : 'ies'}` : 'nobody online right now'}
            />
            <Tile
              icon={FileText} label="Trip queries" value={n(totals.queries)}
              sub={`${n(totals.activeQueries)} open · ${n(totals.quotes)} quotes built`}
            />
            <Tile
              icon={BriefcaseBusiness} label="Bookings" value={n(totals.bookings)}
              sub={`${inrShort(totals.bookedValue)} gross booking value`}
            />
            <Tile
              icon={Wallet} label="Collected" value={inrShort(totals.collected)}
              meter={ratio(totals.collected, totals.bookedValue)}
              sub={`${ratio(totals.collected, totals.bookedValue)}% of booked · ${inrShort(totals.balanceDue)} outstanding`}
            />
            <Tile
              icon={Receipt} label="Subscription revenue" value={inrShort(totals.subscriptionRevenue)}
              sub={`${n(totals.invoices)} client GST invoices · ${inrShort(totals.gstCollected)} tax`}
            />
          </div>

          <MarketplacePanel />

          {/* Toolbar */}
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 shadow-xs">
              {VIEWS.map((v) => (
                <button
                  key={v.key}
                  onClick={() => setView(v.key)}
                  className={`rounded-[7px] px-3.5 py-1.5 text-[13px] font-semibold tracking-tight transition ${
                    view === v.key ? 'bg-slate-900 text-white shadow-xs' : 'text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
            <div className="relative">
              <Search size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                className="input !w-60 !pl-9"
                placeholder="Search company…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          {/* Client-wise table */}
          <div className="card card-flush overflow-x-auto rt-wrap">
            <ClientPaged rows={rows}>{(pageRows) => (
            <table className="rt w-full border-collapse text-[13px]">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
                  <th
                    className={`group/th cursor-pointer whitespace-nowrap bg-slate-50/80 ${cell} ${stickyCol} md:min-w-[210px]`}
                    onClick={() => toggleSort('name')}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      Company <SortIcon active={sort.key === 'name'} dir={sort.dir} />
                    </span>
                  </th>
                  <th className={`whitespace-nowrap ${cell}`}>Status</th>
                  {cols.map((c) => (
                    <th
                      key={c.key}
                      className={`group/th cursor-pointer whitespace-nowrap text-right ${cell} ${sort.key === c.key ? 'text-brand-700' : ''}`}
                      onClick={() => toggleSort(c.key)}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {c.label} <SortIcon active={sort.key === c.key} dir={sort.dir} />
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {!rows.length && (
                  <tr>
                    <td colSpan={cols.length + 2} className="px-4 py-12 text-center text-slate-400">
                      No companies match “{search}”.
                    </td>
                  </tr>
                )}
                {pageRows.map((c) => (
                  <tr key={c._id} className="group border-b border-slate-100 last:border-0 md:hover:bg-slate-50/70">
                    <td data-card="title" className={`${cell} ${stickyCol} md:bg-white md:group-hover:bg-slate-50/70`}>
                      <Link to={`/owner/companies/${c._id}`} className="flex items-center gap-2.5 group/name">
                        <Building2 size={15} className="shrink-0 text-slate-300" />
                        <span className="min-w-0">
                          <span className="block truncate font-semibold text-slate-900 group-hover/name:text-brand-700">{c.name}</span>
                          <span className="block text-[11px] font-normal text-slate-500">Client since {fmtDate(c.createdAt)}</span>
                        </span>
                      </Link>
                    </td>
                    <td data-th="Status" className={cell}><SubscriptionBadge org={c} /></td>
                    {cols.map((col) => {
                      const raw = col.get(c);
                      const blank = col.blankWhen ? col.blankWhen(c) : !col.text && !raw;
                      const text = col.meter ? <WinMeter value={raw} />
                        : col.render ? col.render(c)
                        : col.money ? inr(raw) : n(raw);
                      return (
                        <td
                          key={col.key}
                          data-th={col.label}
                          className={`${cell} text-right tabular-nums ${
                            blank ? 'text-slate-400'
                              : col.tone === 'amber' ? 'font-semibold text-amber-600'
                              : col.tone === 'red' ? 'font-semibold text-red-600'
                              : 'text-slate-700'
                          }`}
                        >
                          {blank ? '–' : text}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
              {rows.length > 1 && (
                <tfoot>
                  <tr className="border-t border-slate-300 bg-slate-50 text-slate-900">
                    <th data-card="title" className={`bg-slate-50 text-left font-bold ${cell} ${stickyCol}`}>
                      All clients ({rows.length})
                    </th>
                    <th className={`rt-desktop ${cell}`} />
                    {cols.map((col) => {
                      const t = colTotal(col);
                      return (
                        <th
                          key={col.key}
                          data-th={col.label}
                          className={`${cell} text-right font-bold tabular-nums ${col.noTotal || !t ? 'text-slate-300' : ''}`}
                        >
                          {col.noTotal ? '–' : !t ? '–' : col.money ? inr(t) : n(t)}
                        </th>
                      );
                    })}
                  </tr>
                </tfoot>
              )}
            </table>
            )}</ClientPaged>
          </div>

          <p className="mt-2.5 text-[12px] text-slate-400">
            Click any column header to sort · click a company to open its full breakdown · Export CSV includes every metric, not just this view.
          </p>
        </>
      )}
    </div>
  );
}
