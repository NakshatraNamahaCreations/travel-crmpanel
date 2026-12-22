import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { AlertTriangle, ArrowLeft, Ban, CheckCircle2, ExternalLink, FileText, Loader2, RotateCcw, XCircle } from 'lucide-react';
import { ownerSuppliersApi } from '../../api/supplier.js';
import Modal from '../../components/ui/Modal.jsx';
import { StatusPill, fmtDate, inr } from '../../components/supplier/SupplierFields.jsx';

// Owner panel: one supplier's full details, documents and listings, with Approve / Reject /
// Block / Unblock.

const DOCS = [['panCard', 'PAN card'], ['gstCertificate', 'GST certificate'], ['tradeLicence', 'Trade licence'], ['vehicleRc', 'Vehicle RC']];
const VTYPE = { car: 'Car / Sedan', suv: 'SUV', tempo: 'Tempo Traveller', bus: 'Bus', other: 'Other' };

function Row({ label, value, mono }) {
  return (
    <div className="flex flex-col gap-0.5 py-2 sm:flex-row sm:gap-4">
      <dt className="w-44 shrink-0 text-[13px] text-slate-500">{label}</dt>
      <dd className={`text-[13.5px] text-slate-800 ${mono ? 'font-mono' : ''}`}>{value || '—'}</dd>
    </div>
  );
}

const emailNote = (email) => {
  if (!email) return '';
  if (email.sent) return ' Email sent to the supplier.';
  return email.reason === 'not_configured' ? ' (Email is not set up on the server, so no email was sent.)' : ' (The email could not be sent.)';
};

export default function SupplierDetailPage() {
  const { id } = useParams();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({ queryKey: ['owner-supplier', id], queryFn: () => ownerSuppliersApi.get(id) });
  const [dialog, setDialog] = useState(null); // 'reject' | 'block'
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');

  const act = async (kind, fn, msg) => {
    try {
      setBusy(kind);
      const r = await fn();
      toast.success(msg + emailNote(r?.email), { duration: 5000 });
      setDialog(null);
      setReason('');
      qc.invalidateQueries({ queryKey: ['owner-supplier', id] });
      qc.invalidateQueries({ queryKey: ['owner-suppliers'] });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  if (isLoading) return <p className="text-sm text-slate-500">Loading…</p>;
  if (!data) return <p className="text-sm text-slate-500">Supplier not found.</p>;
  const { supplier: s, hotels = [], vehicles = [] } = data;
  const docs = DOCS.filter(([k]) => k !== 'vehicleRc' || s.type === 'transport');

  return (
    <div className="space-y-5">
      <div>
        <Link to="/owner/suppliers" className="inline-flex items-center gap-1 text-[13px] text-slate-500 hover:text-slate-800"><ArrowLeft size={14} /> Suppliers</Link>
        <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-h1 text-slate-900">{s.businessName} <StatusPill status={s.status} /></h1>
            <p className="text-[13px] text-slate-500">
              {s.type === 'hotel' ? 'Hotel' : `Transport${s.transportKinds?.length ? ` — ${s.transportKinds.join(', ')}` : ''}`} · signed up {fmtDate(s.createdAt)}
              {s.approvedAt && <> · approved {fmtDate(s.approvedAt)}</>}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {['pending', 'rejected'].includes(s.status) && (
              <button className="btn-primary" disabled={!!busy} onClick={() => act('approve', () => ownerSuppliersApi.approve(id), 'Supplier approved.')}>
                {busy === 'approve' ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle2 size={14} />} Approve
              </button>
            )}
            {s.status === 'pending' && (
              <button className="btn-secondary text-red-600" onClick={() => setDialog('reject')}><XCircle size={14} /> Reject</button>
            )}
            {s.status !== 'blocked' && s.status !== 'rejected' && (
              <button className="btn-secondary" onClick={() => setDialog('block')}><Ban size={14} /> Block</button>
            )}
            {s.status === 'blocked' && (
              <button className="btn-secondary" disabled={!!busy} onClick={() => act('unblock', () => ownerSuppliersApi.unblock(id), 'Supplier unblocked.')}>
                <RotateCcw size={14} /> Unblock
              </button>
            )}
          </div>
        </div>
      </div>

      {s.status === 'rejected' && s.rejectionReason && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-[13px] text-red-800"><b>Rejected:</b> {s.rejectionReason}</div>
      )}
      {s.status === 'blocked' && (
        <div className="rounded-xl border border-slate-300 bg-slate-100 p-3 text-[13px] text-slate-700"><b>Blocked.</b> {s.blockReason || ''} The supplier cannot sign in and their listings are hidden from agents.</div>
      )}
      {s.bankUpdatedAt && (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[13px] text-amber-800">
          <AlertTriangle size={16} className="mt-0.5 shrink-0" /> Bank details updated on {fmtDate(s.bankUpdatedAt)}. Please check them before the next payment.
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <div className="card">
          <h2 className="mb-1 text-[15px] font-semibold text-slate-900">Business and contact</h2>
          <dl className="divide-y divide-slate-100">
            <Row label="Contact person" value={s.contactName} />
            <Row label="Phone" value={s.phone} />
            <Row label="Email" value={s.email} />
            <Row label="Address" value={s.address} />
            <Row label="City / State" value={[s.city, s.state, s.pincode].filter(Boolean).join(', ')} />
            <Row label="GSTIN" value={s.gstin} mono />
            <Row label="PAN" value={s.pan} mono />
            <Row label="Last sign-in" value={s.lastLoginAt ? fmtDate(s.lastLoginAt) : 'Never'} />
          </dl>
        </div>
        <div className="space-y-5">
          <div className="card">
            <h2 className="mb-1 text-[15px] font-semibold text-slate-900">Bank details</h2>
            <dl className="divide-y divide-slate-100">
              <Row label="Account holder" value={s.bank?.accountHolder} />
              <Row label="Account number" value={s.bank?.accountNumber} mono />
              <Row label="IFSC" value={s.bank?.ifsc} mono />
              <Row label="Bank" value={s.bank?.bankName} />
              <Row label="Last changed" value={s.bankUpdatedAt ? fmtDate(s.bankUpdatedAt) : 'Not changed since sign-up'} />
            </dl>
          </div>
          <div className="card">
            <h2 className="mb-2 text-[15px] font-semibold text-slate-900">Documents</h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {docs.map(([k, label]) => (
                s.documents?.[k] ? (
                  <a key={k} href={s.documents[k]} target="_blank" rel="noreferrer" className="flex items-center gap-2 rounded-lg border border-slate-200 px-3 py-2 text-[13px] hover:border-brand-300 hover:bg-brand-50/40">
                    <FileText size={15} className="text-brand-600" /> <span className="flex-1">{label}</span> <ExternalLink size={13} className="text-slate-400" />
                  </a>
                ) : (
                  <div key={k} className="flex items-center gap-2 rounded-lg border border-dashed border-slate-200 px-3 py-2 text-[13px] text-slate-400">
                    <FileText size={15} /> {label} — not uploaded
                  </div>
                )
              ))}
            </div>
            {s.documentsUpdatedAt && <p className="mt-2 text-xs text-slate-500">Documents changed on {fmtDate(s.documentsUpdatedAt)}</p>}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-2 text-[15px] font-semibold text-slate-900">{s.type === 'hotel' ? `Hotels (${hotels.length})` : `Vehicles (${vehicles.length})`}</h2>
        {s.type === 'hotel' ? (
          hotels.length === 0 ? <p className="text-[13px] text-slate-500">No hotels added yet.</p> : (
            <div className="divide-y divide-slate-100">
              {hotels.map((h) => (
                <div key={h._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                  <span className="font-medium text-slate-800">{h.name} <span className="text-slate-500">· {[h.city, h.state].filter(Boolean).join(', ')}{h.starRating ? ` · ${h.starRating}★` : ''}</span></span>
                  <span className="flex items-center gap-3 text-slate-600">
                    {h.rooms?.length || 0} room types · {h.rooms?.reduce((n, r) => n + (r.totalRooms || 0), 0) || 0} rooms
                    {h.rooms?.length > 0 && <> · from {inr(Math.min(...h.rooms.map((r) => r.basePrice || 0)))}</>}
                    <StatusPill status={h.status} />
                  </span>
                </div>
              ))}
            </div>
          )
        ) : (
          vehicles.length === 0 ? <p className="text-[13px] text-slate-500">No vehicles added yet.</p> : (
            <div className="divide-y divide-slate-100">
              {vehicles.map((v) => (
                <div key={v._id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-[13px]">
                  <span className="font-medium text-slate-800">{v.model} <span className="text-slate-500">· {VTYPE[v.vehicleType]} · {v.registrationNumber} · {v.seats} seats · {v.ac ? 'AC' : 'Non-AC'}</span></span>
                  <span className="flex items-center gap-3 text-slate-600">
                    {v.pricing?.perDay != null && <>{inr(v.pricing.perDay)}/day</>}
                    {v.pricing?.perKm != null && <> · {inr(v.pricing.perKm)}/km</>}
                    <StatusPill status={v.status} />
                  </span>
                </div>
              ))}
            </div>
          )
        )}
      </div>

      {s.statusHistory?.length > 0 && (
        <div className="card">
          <h2 className="mb-2 text-[15px] font-semibold text-slate-900">History</h2>
          <ul className="space-y-1.5 text-[13px]">
            {[...s.statusHistory].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap items-center gap-2 text-slate-600">
                <span className="w-28 text-slate-400">{fmtDate(h.at)}</span>
                <StatusPill status={h.status} />
                {h.reason && <span>{h.reason}</span>}
                {h.by?.name && <span className="text-slate-400">by {h.by.name}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}

      <Modal open={!!dialog} onClose={() => setDialog(null)} title={dialog === 'reject' ? 'Reject application' : 'Block supplier'}>
        <div className="space-y-3">
          <p className="text-[13px] text-slate-600">
            {dialog === 'reject'
              ? 'The supplier will see this reason when they try to sign in, and it will be emailed to them. They can sign up again after fixing it.'
              : 'The supplier will not be able to sign in, and their hotels / vehicles will be hidden from agents. You can unblock them later.'}
          </p>
          <div>
            <label className="label">Reason {dialog === 'block' && <span className="label-optional">(optional)</span>}</label>
            <textarea className="input min-h-[90px]" value={reason} onChange={(e) => setReason(e.target.value)}
              placeholder={dialog === 'reject' ? 'e.g. PAN card photo is not clear. Please upload again.' : ''} />
          </div>
          <div className="flex justify-end gap-2">
            <button className="btn-secondary" onClick={() => setDialog(null)}>Cancel</button>
            {dialog === 'reject' ? (
              <button className="btn-primary bg-red-600 hover:bg-red-700" disabled={!reason.trim() || !!busy}
                onClick={() => act('reject', () => ownerSuppliersApi.reject(id, reason.trim()), 'Application rejected.')}>
                {busy === 'reject' && <Loader2 size={14} className="animate-spin" />} Reject
              </button>
            ) : (
              <button className="btn-primary bg-slate-800 hover:bg-slate-900" disabled={!!busy}
                onClick={() => act('block', () => ownerSuppliersApi.block(id, reason.trim()), 'Supplier blocked.')}>
                {busy === 'block' && <Loader2 size={14} className="animate-spin" />} Block
              </button>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
