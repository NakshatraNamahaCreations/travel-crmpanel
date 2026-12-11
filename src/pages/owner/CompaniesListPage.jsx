import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Pagination, { useClientPage } from '../../components/ui/Pagination.jsx';
import toast from 'react-hot-toast';
import { Plus, Building2, QrCode } from 'lucide-react';
import { ownerApi } from '../../api/owner.js';
import Modal from '../../components/ui/Modal.jsx';
import OrgWhatsappModal from '../../components/owner/OrgWhatsappModal.jsx';

const fmtDate = (d) => (d ? new Date(d).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
const inr = (v) => `₹${Number(v || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
const num = (v) => Number(v || 0).toLocaleString('en-IN');

// Right-aligned numeric cell — an empty value reads as a dash, not a loud zero.
function Num({ label, value, money }) {
  const blank = !value;
  return (
    <td
      data-th={label}
      className={`px-4 py-3 text-right tabular-nums ${blank ? 'text-slate-400' : 'text-slate-700'}`}
    >
      {blank ? '–' : money ? inr(value) : num(value)}
    </td>
  );
}

export function SubscriptionBadge({ org }) {
  if (!org.isActive) {
    return <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-600">Suspended</span>;
  }
  const status = org.subscriptionStatus || 'active';
  if (status === 'expired') {
    return <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">Expired</span>;
  }
  if (status === 'expiring') {
    return <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">Expiring soon</span>;
  }
  return <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">Active</span>;
}

const EMPTY_FORM = { name: '', adminName: '', adminEmail: '', adminPassword: '', planId: '' };

export default function CompaniesListPage() {
  const qc = useQueryClient();
  const { data: orgs = [], isLoading } = useQuery({ queryKey: ['owner-orgs'], queryFn: ownerApi.listOrganizations });
  const { data: plans = [] } = useQuery({ queryKey: ['owner-plans'], queryFn: ownerApi.listPlans });
  const pg = useClientPage(orgs, 20);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  // The company whose WhatsApp number is being linked, or null when the dialog is closed.
  const [whatsappOrg, setWhatsappOrg] = useState(null);

  const createMut = useMutation({
    mutationFn: () => ownerApi.createOrganization({ ...form, planId: form.planId || undefined }),
    onSuccess: () => {
      toast.success('Company created');
      setOpen(false);
      setForm(EMPTY_FORM);
      qc.invalidateQueries({ queryKey: ['owner-orgs'] });
    },
    onError: (e) => toast.error(e.message),
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Companies</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            {orgs.length} tenant compan{orgs.length === 1 ? 'y' : 'ies'} on the platform
          </p>
        </div>
        <button className="btn-primary" onClick={() => setOpen(true)}>
          <Plus size={15} /> New Company
        </button>
      </div>

      <div className="card card-flush overflow-x-auto rt-wrap">
        <table className="rt w-full border-collapse text-[13px]">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-left text-[11px] font-semibold uppercase tracking-[0.06em] text-slate-500">
              <th className="whitespace-nowrap px-4 py-3">Company</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Users</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Queries</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Bookings</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Booked Value</th>
              <th className="whitespace-nowrap px-4 py-3 text-right">Collected</th>
              <th className="whitespace-nowrap px-4 py-3">Plan</th>
              <th className="whitespace-nowrap px-4 py-3">Expires</th>
              <th className="whitespace-nowrap px-4 py-3">Status</th>
              <th className="whitespace-nowrap px-4 py-3">Last Activity</th>
              <th className="whitespace-nowrap px-4 py-3">WhatsApp</th>
            </tr>
          </thead>
          <tbody>
            {isLoading && (
              <tr><td colSpan={11} className="px-4 py-12 text-center text-slate-400">Loading…</td></tr>
            )}
            {!isLoading && !orgs.length && (
              <tr><td colSpan={11} className="px-4 py-12 text-center text-slate-400">No companies yet — create the first one.</td></tr>
            )}
            {pg.pageRows.map((o) => (
              <tr key={o._id} className="group border-b border-slate-100 last:border-0 md:hover:bg-slate-50/70">
                <td data-card="title" className="px-4 py-3">
                  <Link to={`/owner/companies/${o._id}`} className="group/name flex items-center gap-2.5">
                    <Building2 size={15} className="shrink-0 text-slate-300" />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-slate-900 group-hover/name:text-brand-700">{o.name}</span>
                      <span className="block text-[11px] font-normal text-slate-500">Client since {fmtDate(o.createdAt)}</span>
                    </span>
                  </Link>
                </td>
                <Num label="Users" value={o.users} />
                <Num label="Queries" value={o.queries} />
                <Num label="Bookings" value={o.bookings} />
                <Num label="Booked Value" value={o.bookedValue} money />
                <Num label="Collected" value={o.collected} money />
                <td data-th="Plan" className="px-4 py-3 text-slate-700">{o.subscription?.planName || <span className="text-slate-300">–</span>}</td>
                <td data-th="Expires" className="px-4 py-3 text-slate-700">{o.subscription?.expiresAt ? fmtDate(o.subscription.expiresAt) : 'Never'}</td>
                <td data-th="Status" className="px-4 py-3"><SubscriptionBadge org={o} /></td>
                <td data-th="Last Activity" className="px-4 py-3 text-slate-500">{o.lastActivityAt ? fmtDate(o.lastActivityAt) : <span className="text-slate-300">–</span>}</td>
                <td data-th="WhatsApp" className="px-4 py-3">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 rounded border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:border-slate-300 hover:text-slate-900"
                    onClick={() => setWhatsappOrg(o)}
                  >
                    <QrCode size={14} /> Connect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pb-4"><Pagination page={pg.page} totalPages={pg.totalPages} onChange={pg.setPage} /></div>
      </div>

      {whatsappOrg && (
        <OrgWhatsappModal org={whatsappOrg} onClose={() => setWhatsappOrg(null)} />
      )}

      <Modal open={open} onClose={() => setOpen(false)} title="New Company">
        <form
          className="space-y-4"
          onSubmit={(e) => { e.preventDefault(); createMut.mutate(); }}
        >
          <div>
            <label className="label">Company Name</label>
            <input className="input" value={form.name} onChange={set('name')} placeholder="e.g. Blue Lagoon Travels" required />
          </div>
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">First Admin Account</p>
            <div className="space-y-3">
              <input className="input" value={form.adminName} onChange={set('adminName')} placeholder="Admin name" required />
              <input className="input" type="email" value={form.adminEmail} onChange={set('adminEmail')} placeholder="admin@company.com" required />
              <input className="input" type="password" value={form.adminPassword} onChange={set('adminPassword')} placeholder="Password (min 6 chars)" minLength={6} required />
            </div>
          </div>
          <div>
            <label className="label">Plan (optional — record a payment later to activate)</label>
            <select className="input" value={form.planId} onChange={set('planId')}>
              <option value="">No plan (never expires)</option>
              {plans.filter((p) => p.isActive).map((p) => (
                <option key={p._id} value={p._id}>{p.name} — ₹{p.price} / {p.durationMonths} mo</option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50" onClick={() => setOpen(false)}>Cancel</button>
            <button type="submit" className="btn-primary" disabled={createMut.isPending}>
              {createMut.isPending ? 'Creating…' : 'Create Company'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
