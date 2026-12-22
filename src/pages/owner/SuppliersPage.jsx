import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Bus, Copy, Hotel, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { ownerSuppliersApi } from '../../api/supplier.js';
import { useDebounced } from '../../hooks/useDebounced.js';
import { StatusPill, fmtDate } from '../../components/supplier/SupplierFields.jsx';

// Owner panel: Supplier Marketplace sign-ups — hotel owners and transport operators.

const TABS = [['pending', 'Waiting'], ['approved', 'Approved'], ['rejected', 'Rejected'], ['blocked', 'Blocked'], ['', 'All']];

export default function SuppliersPage() {
  const [status, setStatus] = useState('pending');
  const [type, setType] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search, 300);

  const { data, isLoading } = useQuery({
    queryKey: ['owner-suppliers', status, type, q, page],
    queryFn: () => ownerSuppliersApi.list({ status: status || undefined, type: type || undefined, search: q || undefined, page, limit: 20 }),
    placeholderData: keepPreviousData,
  });
  const rows = data?.suppliers || [];
  const counts = data?.counts || {};
  const meta = data?.meta;
  const signupLink = `${window.location.origin}/supplier/signup`;

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Suppliers</h1>
          <p className="mt-1 text-[13px] text-slate-500">Hotel owners and transport operators who signed up for the marketplace.</p>
        </div>
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-[13px]">
          <span className="text-slate-500">Sign-up link:</span>
          <span className="max-w-[260px] truncate font-medium text-slate-800">{signupLink}</span>
          <button className="rounded p-1 text-slate-500 hover:bg-slate-100" title="Copy link"
            onClick={() => navigator.clipboard?.writeText(signupLink).then(() => toast.success('Link copied'))}>
            <Copy size={14} />
          </button>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-xl bg-slate-100 p-1">
          {TABS.map(([k, label]) => (
            <button key={k || 'all'} onClick={() => { setStatus(k); setPage(1); }}
              className={`rounded-lg px-3 py-1.5 text-[13px] font-medium transition ${status === k ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}>
              {label} <span className="ml-1 text-xs text-slate-400">{k ? counts[k] ?? 0 : counts.all ?? 0}</span>
            </button>
          ))}
        </div>
        <select className="input w-auto" value={type} onChange={(e) => { setType(e.target.value); setPage(1); }}>
          <option value="">Hotel and transport</option>
          <option value="hotel">Hotels only</option>
          <option value="transport">Transport only</option>
        </select>
        <div className="relative min-w-[220px] flex-1 sm:max-w-xs">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input className="input pl-8" placeholder="Search name, email, phone, city" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
        </div>
      </div>

      <div className="card card-flush overflow-x-auto">
        <table className="w-full min-w-[760px] text-left text-[13px]">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Signed up</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {isLoading && <tr><td colSpan={6} className="px-4 py-8 text-center text-slate-500">Loading…</td></tr>}
            {!isLoading && rows.length === 0 && (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No suppliers here yet. Share the sign-up link with hotel owners and transport operators.</td></tr>
            )}
            {rows.map((s) => (
              <tr key={s._id} className="hover:bg-slate-50/60">
                <td className="px-4 py-3">
                  <Link to={`/owner/suppliers/${s._id}`} className="link">{s.businessName}</Link>
                  {s.bankUpdatedAt && <p className="text-[11px] text-amber-700">Bank changed {fmtDate(s.bankUpdatedAt)}</p>}
                </td>
                <td className="px-4 py-3">
                  <span className="flex items-center gap-1.5 text-slate-700">
                    {s.type === 'hotel' ? <Hotel size={14} /> : <Bus size={14} />}
                    {s.type === 'hotel' ? 'Hotel' : `Transport${s.transportKinds?.length ? ` (${s.transportKinds.join(', ')})` : ''}`}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-700">{s.contactName}<p className="text-xs text-slate-500">{s.phone} · {s.email}</p></td>
                <td className="px-4 py-3 text-slate-700">{[s.city, s.state].filter(Boolean).join(', ')}</td>
                <td className="px-4 py-3 text-slate-600">{fmtDate(s.createdAt)}</td>
                <td className="px-4 py-3"><StatusPill status={s.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {meta && meta.totalPages > 1 && (
        <div className="mt-3 flex items-center justify-end gap-2 text-[13px]">
          <button className="btn-secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span className="text-slate-500">Page {meta.page} of {meta.totalPages}</span>
          <button className="btn-secondary" disabled={page >= meta.totalPages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
