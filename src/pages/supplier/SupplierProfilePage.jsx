import { useState } from 'react';
import toast from 'react-hot-toast';
import { KeyRound, Landmark, Loader2, Store, FileText } from 'lucide-react';
import { supplierApi, setSupplierToken } from '../../api/supplier.js';
import { useSupplierAuth } from '../../store/SupplierAuthContext.jsx';
import { Field, FileUploadField, StatusPill, fmtDate } from '../../components/supplier/SupplierFields.jsx';

// Supplier's own Profile & Bank page: contact, address, documents, bank details, password.

function Card({ icon: Icon, title, children, note }) {
  return (
    <div className="card space-y-4">
      <div>
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-slate-900"><Icon size={17} className="text-brand-600" /> {title}</h2>
        {note && <p className="mt-0.5 text-xs text-slate-500">{note}</p>}
      </div>
      {children}
    </div>
  );
}

const errMap = (err) => Object.fromEntries((err.response?.data?.details || []).map((d) => [d.field, d.message]));

export default function SupplierProfilePage() {
  const { supplier: s, setSupplier } = useSupplierAuth();
  const [p, setP] = useState({
    contactName: s.contactName || '', phone: s.phone || '', address: s.address || '', city: s.city || '', state: s.state || '', pincode: s.pincode || '',
    documents: { gstCertificate: '', panCard: '', tradeLicence: '', vehicleRc: '', ...(s.documents || {}) },
  });
  const [bank, setBank] = useState({ accountHolder: '', accountNumber: '', ifsc: '', bankName: '', ...(s.bank || {}) });
  const [pw, setPw] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [busy, setBusy] = useState('');
  const [errors, setErrors] = useState({});

  const setF = (k) => (e) => setP((x) => ({ ...x, [k]: e.target.value }));
  const setDoc = (k) => (url) => setP((x) => ({ ...x, documents: { ...x.documents, [k]: url } }));

  const run = async (which, fn, okMsg) => {
    try {
      setBusy(which);
      setErrors({});
      await fn();
      toast.success(okMsg);
    } catch (err) {
      setErrors(errMap(err));
      toast.error(err.message);
    } finally {
      setBusy('');
    }
  };

  const saveProfile = (e) => {
    e.preventDefault();
    const documents = { ...p.documents };
    if (s.type !== 'transport') delete documents.vehicleRc;
    run('profile', async () => setSupplier(await supplierApi.updateProfile({ ...p, documents })), 'Profile saved');
  };
  const saveBank = (e) => {
    e.preventDefault();
    run('bank', async () => setSupplier(await supplierApi.updateBank({ ...bank, ifsc: bank.ifsc.trim().toUpperCase() })), 'Bank details saved');
  };
  const savePw = (e) => {
    e.preventDefault();
    if (pw.newPassword.length < 6) return toast.error('New password must be at least 6 characters');
    if (pw.newPassword !== pw.confirm) return toast.error('New passwords do not match');
    return run('pw', async () => {
      const r = await supplierApi.changePassword({ currentPassword: pw.currentPassword, newPassword: pw.newPassword });
      if (r?.token) setSupplierToken(r.token);
      setPw({ currentPassword: '', newPassword: '', confirm: '' });
    }, 'Password changed');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-h1 text-slate-900">Profile & Bank</h1>
        <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-slate-500">
          {s.businessName} · {s.type === 'transport' ? 'Transport' : 'Hotel'} supplier <StatusPill status={s.status} />
        </p>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <form onSubmit={saveProfile} className="space-y-5">
          <Card icon={Store} title="Contact and address" note="Business name, PAN and GSTIN can only be changed by our team — contact support.">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Business name"><input className="input bg-slate-50" value={s.businessName} disabled /></Field>
              <Field label="Email"><input className="input bg-slate-50" value={s.email} disabled /></Field>
              <Field label="PAN"><input className="input bg-slate-50" value={s.pan || ''} disabled /></Field>
              <Field label="GSTIN"><input className="input bg-slate-50" value={s.gstin || '—'} disabled /></Field>
              <Field label="Contact person" error={errors.contactName}><input className="input" value={p.contactName} onChange={setF('contactName')} /></Field>
              <Field label="Phone" error={errors.phone}><input className="input" value={p.phone} onChange={setF('phone')} /></Field>
              <Field label="Address" error={errors.address} className="sm:col-span-2"><textarea className="input min-h-[60px]" value={p.address} onChange={setF('address')} /></Field>
              <Field label="City" error={errors.city}><input className="input" value={p.city} onChange={setF('city')} /></Field>
              <Field label="State" error={errors.state}><input className="input" value={p.state} onChange={setF('state')} /></Field>
              <Field label="PIN code" optional error={errors.pincode}><input className="input" value={p.pincode} onChange={setF('pincode')} maxLength={6} /></Field>
            </div>
          </Card>
          <Card icon={FileText} title="Documents">
            <div className="grid gap-4 sm:grid-cols-2">
              <FileUploadField label="PAN card" value={p.documents.panCard} onChange={setDoc('panCard')} uploader={supplierApi.upload} />
              <FileUploadField label="GST certificate" optional value={p.documents.gstCertificate} onChange={setDoc('gstCertificate')} uploader={supplierApi.upload} />
              <FileUploadField label="Trade licence" optional value={p.documents.tradeLicence} onChange={setDoc('tradeLicence')} uploader={supplierApi.upload} />
              {s.type === 'transport' && <FileUploadField label="Vehicle RC" optional value={p.documents.vehicleRc} onChange={setDoc('vehicleRc')} uploader={supplierApi.upload} />}
            </div>
            <div className="flex justify-end">
              <button className="btn-primary" disabled={busy === 'profile'}>{busy === 'profile' && <Loader2 size={14} className="animate-spin" />} Save profile</button>
            </div>
          </Card>
        </form>

        <div className="space-y-5">
          <form onSubmit={saveBank}>
            <Card icon={Landmark} title="Bank details" note={`Payments for your bookings will be sent here.${s.bankUpdatedAt ? ` Last changed on ${fmtDate(s.bankUpdatedAt)}.` : ''}`}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Account holder name" error={errors.accountHolder}><input className="input" value={bank.accountHolder} onChange={(e) => setBank({ ...bank, accountHolder: e.target.value })} /></Field>
                <Field label="Account number" error={errors.accountNumber}><input className="input" value={bank.accountNumber} onChange={(e) => setBank({ ...bank, accountNumber: e.target.value })} /></Field>
                <Field label="IFSC" error={errors.ifsc}><input className="input uppercase" value={bank.ifsc} onChange={(e) => setBank({ ...bank, ifsc: e.target.value })} maxLength={11} /></Field>
                <Field label="Bank name" error={errors.bankName}><input className="input" value={bank.bankName} onChange={(e) => setBank({ ...bank, bankName: e.target.value })} /></Field>
              </div>
              <p className="text-xs text-amber-700">Our team is told when bank details change, and may check them before the next payment.</p>
              <div className="flex justify-end">
                <button className="btn-primary" disabled={busy === 'bank'}>{busy === 'bank' && <Loader2 size={14} className="animate-spin" />} Save bank details</button>
              </div>
            </Card>
          </form>

          <form onSubmit={savePw}>
            <Card icon={KeyRound} title="Change password">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Current password"><input type="password" className="input" value={pw.currentPassword} onChange={(e) => setPw({ ...pw, currentPassword: e.target.value })} autoComplete="current-password" /></Field>
                <Field label="New password"><input type="password" className="input" value={pw.newPassword} onChange={(e) => setPw({ ...pw, newPassword: e.target.value })} autoComplete="new-password" /></Field>
                <Field label="Confirm new password"><input type="password" className="input" value={pw.confirm} onChange={(e) => setPw({ ...pw, confirm: e.target.value })} autoComplete="new-password" /></Field>
              </div>
              <div className="flex justify-end">
                <button className="btn-primary" disabled={busy === 'pw'}>{busy === 'pw' && <Loader2 size={14} className="animate-spin" />} Change password</button>
              </div>
            </Card>
          </form>
        </div>
      </div>
    </div>
  );
}
