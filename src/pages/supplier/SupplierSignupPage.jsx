import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Building2, Bus, CheckCircle2, Hotel, Landmark, FileText, KeyRound, Loader2, Store } from 'lucide-react';
import { supplierAuthApi } from '../../api/supplier.js';
import { checkGstin } from '../../lib/gstin.js';
import { Field, FileUploadField } from '../../components/supplier/SupplierFields.jsx';

// Public sign-up for hotel owners and transport operators on the Supplier Marketplace.
// No login needed. New sign-ups wait for the platform owner's approval.

const EMPTY = {
  type: '', transportKinds: [],
  businessName: '', contactName: '', phone: '', email: '', password: '', confirm: '',
  address: '', city: '', state: '', pincode: '',
  gstin: '', pan: '',
  bank: { accountHolder: '', accountNumber: '', ifsc: '', bankName: '' },
  documents: { gstCertificate: '', panCard: '', tradeLicence: '', vehicleRc: '' },
};

const KINDS = [['cab', 'Cab / Car'], ['tempo', 'Tempo Traveller'], ['bus', 'Bus']];

function validate(f) {
  const e = {};
  if (!f.type) e.type = 'Choose Hotel or Transport';
  if (f.type === 'transport' && !f.transportKinds.length) e.transportKinds = 'Choose at least one';
  if (!f.businessName.trim()) e.businessName = 'Business name is required';
  if (!f.contactName.trim()) e.contactName = 'Contact person is required';
  if (!/^\+?\d{10,13}$/.test(f.phone.replace(/[\s-]/g, ''))) e.phone = 'Enter a valid 10-digit phone number';
  if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'Enter a valid email';
  if (f.password.length < 6) e.password = 'At least 6 characters';
  if (f.confirm !== f.password) e.confirm = 'Passwords do not match';
  if (!f.address.trim()) e.address = 'Address is required';
  if (!f.city.trim()) e.city = 'City is required';
  if (!f.state.trim()) e.state = 'State is required';
  if (f.pincode && !/^\d{6}$/.test(f.pincode)) e.pincode = 'PIN code should be 6 digits';
  if (f.gstin.trim()) {
    const g = checkGstin(f.gstin);
    if (!g.ok) e.gstin = g.error;
    if (!f.documents.gstCertificate) e['documents.gstCertificate'] = 'Please upload your GST certificate';
  }
  if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(f.pan.trim().toUpperCase())) e.pan = 'Enter a valid PAN, like ABCDE1234F';
  if (!f.bank.accountHolder.trim()) e['bank.accountHolder'] = 'Required';
  if (!/^\d{6,18}$/.test(f.bank.accountNumber.replace(/\s/g, ''))) e['bank.accountNumber'] = 'Should be 6 to 18 digits';
  if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(f.bank.ifsc.trim().toUpperCase())) e['bank.ifsc'] = 'Enter a valid IFSC, like SBIN0001234';
  if (!f.bank.bankName.trim()) e['bank.bankName'] = 'Required';
  if (!f.documents.panCard) e['documents.panCard'] = 'Please upload your PAN card';
  return e;
}

function Section({ icon: Icon, title, children }) {
  return (
    <section className="card p-5 sm:p-6">
      <h2 className="mb-4 flex items-center gap-2 text-[15px] font-semibold text-slate-900">
        <Icon size={17} className="text-brand-600" /> {title}
      </h2>
      {children}
    </section>
  );
}

export default function SupplierSignupPage() {
  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const setIn = (group, k) => (e) => setF((p) => ({ ...p, [group]: { ...p[group], [k]: e.target ? e.target.value : e } }));
  const setDoc = (k) => (url) => setF((p) => ({ ...p, documents: { ...p.documents, [k]: url } }));
  const toggleKind = (k) => setF((p) => ({
    ...p,
    transportKinds: p.transportKinds.includes(k) ? p.transportKinds.filter((x) => x !== k) : [...p.transportKinds, k],
  }));

  const submit = async (ev) => {
    ev.preventDefault();
    const e = validate(f);
    setErrors(e);
    if (Object.keys(e).length) {
      toast.error('Please fix the highlighted fields');
      return;
    }
    const { confirm, ...payload } = f;
    payload.pan = payload.pan.trim().toUpperCase();
    payload.bank = { ...payload.bank, ifsc: payload.bank.ifsc.trim().toUpperCase() };
    if (payload.type !== 'transport') { payload.transportKinds = []; payload.documents = { ...payload.documents, vehicleRc: '' }; }
    try {
      setBusy(true);
      await supplierAuthApi.signup(payload);
      setDone(true);
      window.scrollTo(0, 0);
    } catch (err) {
      const details = err.response?.data?.details;
      if (Array.isArray(details)) setErrors(Object.fromEntries(details.map((d) => [d.field, d.message])));
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const err = (k) => errors[k];

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-50 to-surface">
      <header className="bg-slate-900">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4">
          <span className="flex items-center gap-2 text-sm font-bold text-white"><Store size={19} className="text-brand-400" /> Supplier Sign-up</span>
          <Link to="/supplier/login" className="text-sm font-medium text-white/80 hover:text-white">Already registered? Sign in</Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        {done ? (
          <div className="card mx-auto max-w-lg p-8 text-center">
            <CheckCircle2 size={44} className="mx-auto text-emerald-500" />
            <h1 className="mt-3 text-xl font-semibold text-slate-900">Thank you! Your application has been sent.</h1>
            <p className="mt-2 text-[14px] text-slate-600">
              Our team will check your details and documents. We will email you at <b>{f.email}</b> once your account is approved.
              After that you can sign in and add your {f.type === 'transport' ? 'vehicles and prices' : 'hotels, rooms and prices'}.
            </p>
            <Link to="/supplier/login" className="btn-primary mt-6">Go to sign in</Link>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5" noValidate>
            <div>
              <h1 className="text-2xl font-semibold text-slate-900">Register as a supplier</h1>
              <p className="mt-1 text-[14px] text-slate-600">
                Hotel owners and cab / tempo / bus operators: sign up once and travel agents on our platform can book you.
              </p>
            </div>

            <Section icon={Building2} title="What do you offer?">
              <div className="grid gap-3 sm:grid-cols-2">
                {[['hotel', 'Hotel', 'Rooms, prices and availability', Hotel], ['transport', 'Transport', 'Cab, tempo traveller or bus', Bus]].map(([v, label, sub, Icon]) => (
                  <button type="button" key={v} onClick={() => setF((p) => ({ ...p, type: v }))}
                    className={`flex items-center gap-3 rounded-xl border-2 p-4 text-left transition ${f.type === v ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-slate-300'}`}>
                    <Icon size={26} className={f.type === v ? 'text-brand-600' : 'text-slate-400'} />
                    <span>
                      <span className="block text-[15px] font-semibold text-slate-900">{label}</span>
                      <span className="block text-xs text-slate-500">{sub}</span>
                    </span>
                  </button>
                ))}
              </div>
              {err('type') && <p className="mt-2 text-xs text-red-600">{err('type')}</p>}
              {f.type === 'transport' && (
                <div className="mt-4">
                  <p className="label">What vehicles do you run?</p>
                  <div className="flex flex-wrap gap-2">
                    {KINDS.map(([k, label]) => (
                      <label key={k} className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[13px] ${f.transportKinds.includes(k) ? 'border-brand-500 bg-brand-50 text-brand-800' : 'border-slate-200 bg-white'}`}>
                        <input type="checkbox" checked={f.transportKinds.includes(k)} onChange={() => toggleKind(k)} /> {label}
                      </label>
                    ))}
                  </div>
                  {err('transportKinds') && <p className="mt-1 text-xs text-red-600">{err('transportKinds')}</p>}
                </div>
              )}
            </Section>

            <Section icon={Store} title="Business details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Business name" error={err('businessName')}><input className="input" value={f.businessName} onChange={set('businessName')} /></Field>
                <Field label="Contact person" error={err('contactName')}><input className="input" value={f.contactName} onChange={set('contactName')} /></Field>
                <Field label="Phone" error={err('phone')}><input className="input" inputMode="tel" value={f.phone} onChange={set('phone')} placeholder="10-digit mobile" /></Field>
                <Field label="Address" error={err('address')} className="sm:col-span-2"><textarea className="input min-h-[64px]" value={f.address} onChange={set('address')} /></Field>
                <Field label="City" error={err('city')}><input className="input" value={f.city} onChange={set('city')} /></Field>
                <Field label="State" error={err('state')}><input className="input" value={f.state} onChange={set('state')} /></Field>
                <Field label="PIN code" optional error={err('pincode')}><input className="input" inputMode="numeric" maxLength={6} value={f.pincode} onChange={set('pincode')} /></Field>
              </div>
            </Section>

            <Section icon={KeyRound} title="Sign-in details">
              <div className="grid gap-4 sm:grid-cols-3">
                <Field label="Email" error={err('email')}><input className="input" type="email" value={f.email} onChange={set('email')} /></Field>
                <Field label="Password" error={err('password')}><input className="input" type="password" value={f.password} onChange={set('password')} autoComplete="new-password" /></Field>
                <Field label="Confirm password" error={err('confirm')}><input className="input" type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" /></Field>
              </div>
            </Section>

            <Section icon={Landmark} title="Tax and bank details">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="GSTIN" optional error={err('gstin')} hint="Leave empty if you are not GST registered">
                  <input className="input uppercase" value={f.gstin} onChange={set('gstin')} placeholder="27AAPFU0939F1ZV" />
                </Field>
                <Field label="PAN" error={err('pan')}><input className="input uppercase" value={f.pan} onChange={set('pan')} placeholder="ABCDE1234F" maxLength={10} /></Field>
                <Field label="Account holder name" error={err('bank.accountHolder')}><input className="input" value={f.bank.accountHolder} onChange={setIn('bank', 'accountHolder')} /></Field>
                <Field label="Account number" error={err('bank.accountNumber')}><input className="input" inputMode="numeric" value={f.bank.accountNumber} onChange={setIn('bank', 'accountNumber')} /></Field>
                <Field label="IFSC" error={err('bank.ifsc')}><input className="input uppercase" value={f.bank.ifsc} onChange={setIn('bank', 'ifsc')} placeholder="SBIN0001234" maxLength={11} /></Field>
                <Field label="Bank name" error={err('bank.bankName')}><input className="input" value={f.bank.bankName} onChange={setIn('bank', 'bankName')} /></Field>
              </div>
            </Section>

            <Section icon={FileText} title="Documents">
              <p className="-mt-2 mb-4 text-xs text-slate-500">Upload a clear photo or PDF of each (up to 8 MB).</p>
              <div className="grid gap-4 sm:grid-cols-2">
                <FileUploadField label="PAN card" value={f.documents.panCard} onChange={setDoc('panCard')} uploader={supplierAuthApi.uploadPublic} error={err('documents.panCard')} />
                <FileUploadField label="GST certificate" optional={!f.gstin.trim()} value={f.documents.gstCertificate} onChange={setDoc('gstCertificate')} uploader={supplierAuthApi.uploadPublic} error={err('documents.gstCertificate')} />
                <FileUploadField label="Trade licence" optional value={f.documents.tradeLicence} onChange={setDoc('tradeLicence')} uploader={supplierAuthApi.uploadPublic} />
                {f.type === 'transport' && (
                  <FileUploadField label="Vehicle RC" optional hint="You can add RC for each vehicle later too" value={f.documents.vehicleRc} onChange={setDoc('vehicleRc')} uploader={supplierAuthApi.uploadPublic} />
                )}
              </div>
            </Section>

            <div className="flex flex-col-reverse items-stretch gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-xs text-slate-500">Your account will be checked by our team before you can sign in.</p>
              <button type="submit" className="btn-primary px-6 py-2.5" disabled={busy}>
                {busy && <Loader2 size={15} className="animate-spin" />} Submit application
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
