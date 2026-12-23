import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { Clock, Loader2, Store, XCircle, Ban } from 'lucide-react';
import { useSupplierAuth } from '../../store/SupplierAuthContext.jsx';

// Supplier Marketplace sign-in. Separate from the CRM and owner logins.

const NOTICE = {
  pending: { icon: Clock, cls: 'border-amber-200 bg-amber-50 text-amber-800', title: 'Your account is waiting for approval' },
  rejected: { icon: XCircle, cls: 'border-red-200 bg-red-50 text-red-800', title: 'Your application was not approved' },
  blocked: { icon: Ban, cls: 'border-slate-300 bg-slate-100 text-slate-700', title: 'Your account has been blocked' },
};
const CODE_TO_KIND = { SUPPLIER_PENDING: 'pending', SUPPLIER_REJECTED: 'rejected', SUPPLIER_BLOCKED: 'blocked' };

export default function SupplierLoginPage() {
  const { supplier, login, loading } = useSupplierAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState(() => {
    const k = params.get('reason');
    return NOTICE[k] ? { kind: k, text: '' } : null;
  });

  if (!loading && supplier) return <Navigate to="/supplier/dashboard" replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setNotice(null);
    try {
      setBusy(true);
      await login({ email: form.email.trim(), password: form.password });
      navigate(location.state?.from?.pathname || '/supplier/dashboard', { replace: true });
    } catch (err) {
      const kind = CODE_TO_KIND[err.response?.data?.code];
      if (kind) {
        const reason = err.response?.data?.details?.reason;
        setNotice({
          kind,
          text: kind === 'pending'
            ? 'We are checking your details. You will get an email once it is approved.'
            : kind === 'rejected'
              ? (reason ? `Reason: ${reason}. You can sign up again with the same email after fixing this.` : 'You can sign up again with the same email.')
              : 'Please contact support.',
        });
      } else {
        setError(err.message);
      }
    } finally {
      setBusy(false);
    }
  };

  const N = notice && NOTICE[notice.kind];

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-900 via-slate-800 to-brand-900 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2 text-white">
          <Store size={24} className="text-brand-400" />
          <span className="text-lg font-semibold">Supplier Sign-in</span>
        </div>
        <form onSubmit={submit} className="card space-y-4 p-6 shadow-xl sm:p-7">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Welcome back</h1>
            <p className="text-[13px] text-slate-500">For hotel owners and transport operators.</p>
          </div>
          {N && (
            <div className={`flex gap-2.5 rounded-lg border p-3 text-[13px] ${N.cls}`}>
              <N.icon size={18} className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{N.title}</p>
                {notice.text && <p className="mt-0.5">{notice.text}</p>}
              </div>
            </div>
          )}
          {error && <p className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-[13px] text-red-700">{error}</p>}
          <div>
            <label className="label">Email</label>
            <input className="input" type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <label className="label">Password</label>
            <input className="input" type="password" autoComplete="current-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          </div>
          <button type="submit" className="btn-primary w-full py-2.5" disabled={busy}>
            {busy && <Loader2 size={15} className="animate-spin" />} Sign in
          </button>
          <p className="text-center text-[13px] text-slate-500">
            New supplier? <Link to="/supplier/signup" className="link">Register here</Link>
          </p>
        </form>
      </div>
    </div>
  );
}
