import { useState } from 'react';
import { Link, useSearchParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Compass, ArrowLeft, Loader2, Check, ShieldCheck, Eye, EyeOff, Zap } from 'lucide-react';
import toast from 'react-hot-toast';
import { publicApi } from '../api/public.js';
import { setToken } from '../api/client.js';
import { cn } from '../lib/cn.js';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;
const RZP_SCRIPT = 'https://checkout.razorpay.com/v1/checkout.js';

/** Load Razorpay's widget on demand — a visitor reading the landing page does not need it. */
const loadCheckout = () => new Promise((resolve, reject) => {
  if (window.Razorpay) return resolve(window.Razorpay);
  const el = document.createElement('script');
  el.src = RZP_SCRIPT;
  el.onload = () => resolve(window.Razorpay);
  el.onerror = () => reject(new Error('Could not reach the payment page. Check your connection and try again.'));
  document.body.appendChild(el);
});

/**
 * Create your own company.
 *
 * The company is not created here — it is created when Razorpay confirms the payment. Until
 * then this is just a form and an order, so an abandoned checkout leaves nothing behind and
 * nobody ends up with a login they did not pay for.
 */
export default function SignupPage() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const [f, setF] = useState({ companyName: '', adminName: '', adminEmail: '', password: '' });
  // Only what the visitor has actively clicked. The plan shown is worked out below, during
  // render, so the first paint already prices the button — an effect that filled this in
  // afterwards made the page flash 'Continue' before it said what it would charge.
  const [chosenPlanId, setChosenPlanId] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState('');

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ['public-plans'], queryFn: publicApi.plans, staleTime: 300_000,
  });
  const { data: config } = useQuery({
    queryKey: ['signup-config'], queryFn: publicApi.signupConfig,
  });

  // What they clicked, else what the landing-page link carried, else the first plan — so the
  // summary and the button are never blank.
  const linked = params.get('plan') || '';
  const planId = [chosenPlanId, linked, plans?.[0]?._id].find((id) => id && plans?.some((p) => p._id === id)) || '';
  const plan = plans?.find((p) => p._id === planId);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  /** Both paths end the same way: signed in, inside the new company. */
  const enterApp = async (res) => {
    // Straight in — they have just chosen a password; a login form here would read as
    // "did that not work?".
    setToken(res.token, res.user?.role);
    toast.success(`${res.organization.name} is ready`);
    navigate('/', { replace: true });
    // The app reads the session once, at boot, so a full load is the simplest way in.
    window.location.reload();
  };

  const submit = async (e) => {
    e.preventDefault();
    if (!f.companyName.trim()) return toast.error('Company name is required');
    if (!f.adminName.trim()) return toast.error('Your name is required');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.adminEmail.trim())) return toast.error('Enter a valid email');
    if (f.password.length < 8) return toast.error('Password must be at least 8 characters');
    if (!planId) return toast.error('Choose a plan');
    // Said here rather than by greying the button out, so the reason is attached to the press
    // instead of leaving someone wondering why nothing happens.
    if (signupOff) {
      return toast.error('Online payment is not switched on yet — please contact us and we will set your company up.');
    }

    setBusy(demoMode ? 'Creating your company…' : 'Starting payment…');
    try {
      // The server prices the order from the plan; nothing about the amount is sent from here.
      const order = await publicApi.startSignup({ ...f, companyName: f.companyName.trim(), planId });

      // Demo mode: no checkout, no payment. The server decides this, not the browser — asking
      // for a demo completion against a real order is refused there.
      if (order.mode === 'demo') {
        await enterApp(await publicApi.completeDemo(order.orderId));
        return;
      }

      const Razorpay = await loadCheckout();
      setBusy('');

      const rzp = new Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: 'Travel CRM',
        description: `${order.planName} plan — ${order.companyName}`,
        prefill: { name: order.adminName, email: order.adminEmail },
        theme: { color: '#1566d6' },
        handler: async (r) => {
          setBusy('Setting up your company…');
          try {
            await enterApp(await publicApi.verifySignup(r));
          } catch (err) {
            setBusy('');
            // The money is taken and the webhook will still finish the job — say so rather
            // than implying the payment failed.
            toast.error(err.message || 'Payment went through but setup is taking a moment. Try signing in shortly.');
          }
        },
        modal: { ondismiss: () => setBusy('') },
      });
      rzp.on('payment.failed', (resp) => {
        setBusy('');
        toast.error(resp?.error?.description || 'Payment failed. Nothing has been charged.');
      });
      rzp.open();
    } catch (err) {
      setBusy('');
      toast.error(err.message || 'Could not start the payment');
    }
  };

  // Only while a payment is in flight. Signup being switched off is handled by not showing
  // the form at all — a form whose every field refuses to be typed in reads as a broken page,
  // not as "this is not available".
  const disabled = !!busy;
  const signupOff = config?.enabled === false;
  // Demo: the company is created without any payment. The server decides this; the page
  // only has to say so plainly, so nobody mistakes a demo signup for a paid one.
  const demoMode = config?.mode === 'demo';

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-5">
          <Link to="/" className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white"><Compass size={19} /></span>
            <span className="text-[15px] font-bold tracking-tight text-slate-900">Travel CRM</span>
          </Link>
          <Link to="/login" className="text-[13.5px] font-medium text-slate-600 hover:text-slate-900">
            Already have an account? <span className="text-brand-600">Sign in</span>
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-5 py-10">
        <Link to="/" className="inline-flex items-center gap-1.5 text-[13px] text-slate-500 hover:text-slate-700">
          <ArrowLeft size={14} /> Back
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">Create your company</h1>
        <p className="mt-1.5 text-[14px] text-slate-600">
          Your company is set up the moment the payment goes through.
        </p>

        {/* The form is shown either way. Hiding it when payments are not configured yet left a
            page with nothing on it, and a visitor could not even see what signing up involves;
            the one thing that cannot work is saying so where it is about to be pressed. */}
        {demoMode && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-violet-200 bg-violet-50 p-4">
            <Zap size={16} className="mt-px shrink-0 text-violet-600" />
            <p className="text-[13.5px] leading-6 text-violet-900">
              <b className="font-semibold">Demo mode.</b> No payment is taken and nothing is
              charged — the company is created straight away so you can try it. Real payment
              is switched on separately.
            </p>
          </div>
        )}

        {signupOff && (
          <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4">
            <ShieldCheck size={16} className="mt-px shrink-0 text-amber-600" />
            <p className="text-[13.5px] leading-6 text-amber-900">
              <b className="font-semibold">Online payment is not switched on yet.</b> You can
              fill this in, but the final step will not go through. If you need a company
              today, get in touch — or{' '}
              <Link to="/login" className="font-semibold underline">sign in</Link> if you
              already have one.
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
          {/* ---- the form ---- */}
          <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">Company</h2>
            <div className="mt-3">
              <label className="label">Company name</label>
              <input className="input" value={f.companyName} onChange={set('companyName')} placeholder="e.g. Blue Lagoon Travels" disabled={disabled} />
            </div>

            <h2 className="mt-7 text-[13px] font-semibold uppercase tracking-wide text-slate-500">Your admin account</h2>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <div>
                <label className="label">Your name</label>
                <input className="input" value={f.adminName} onChange={set('adminName')} placeholder="e.g. Ershad Ahmed" disabled={disabled} />
              </div>
              <div>
                <label className="label">Email</label>
                <input type="email" className="input" value={f.adminEmail} onChange={set('adminEmail')} placeholder="you@company.com" disabled={disabled} autoComplete="email" />
              </div>
            </div>
            <div className="mt-4">
              <label className="label">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  className="input pr-10"
                  value={f.password}
                  onChange={set('password')}
                  placeholder="At least 8 characters"
                  disabled={disabled}
                  autoComplete="new-password"
                />
                <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600" aria-label={showPassword ? 'Hide password' : 'Show password'}>
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              <p className="mt-1 text-xs text-slate-400">This is how you will sign in.</p>
            </div>

            <h2 className="mt-7 text-[13px] font-semibold uppercase tracking-wide text-slate-500">Plan</h2>
            {plansLoading ? (
              <p className="mt-3 flex items-center gap-2 text-sm text-slate-400"><Loader2 size={14} className="animate-spin" /> Loading plans…</p>
            ) : (
              <div className="mt-3 space-y-2">
                {(plans || []).map((p) => (
                  <label
                    key={p._id}
                    className={cn(
                      'flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition',
                      p._id === planId ? 'border-brand-500 bg-brand-50/50 ring-1 ring-brand-500/20' : 'border-slate-200 hover:border-slate-300'
                    )}
                  >
                    <input type="radio" name="plan" value={p._id} checked={p._id === planId} onChange={() => setChosenPlanId(p._id)} disabled={disabled} className="h-4 w-4 text-brand-600 focus:ring-brand-500" />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[14px] font-semibold text-slate-900">{p.name}</span>
                      {p.description && <span className="block text-[12.5px] text-slate-500">{p.description}</span>}
                    </span>
                    <span className="shrink-0 text-right">
                      <span className="block text-[15px] font-bold text-slate-900">{inr(p.price)}</span>
                      <span className="block text-[11.5px] text-slate-500">{p.durationMonths === 1 ? 'per month' : `for ${p.durationMonths} months`}</span>
                    </span>
                  </label>
                ))}
              </div>
            )}

            <button type="submit" disabled={disabled} className="btn-primary mt-7 w-full justify-center py-3 text-sm">
              {busy ? <><Loader2 size={15} className="animate-spin" /> {busy}</> : demoMode ? 'Create company (demo — no payment)' : plan ? `Pay ${inr(plan.price)} and create company` : 'Continue'}
            </button>
            <p className="mt-2.5 text-center text-[12px] text-slate-400">
              {demoMode
                ? 'Demo mode — your company is created immediately, with nothing charged.'
                : 'You will be taken to Razorpay to pay. Nothing is created until the payment succeeds.'}
            </p>
          </form>

          {/* ---- summary ---- */}
          <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 lg:sticky lg:top-6">
            <h2 className="text-[13px] font-semibold uppercase tracking-wide text-slate-500">Summary</h2>
            {plan ? (
              <>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="text-[15px] font-semibold text-slate-900">{plan.name}</span>
                  <span className="text-xl font-bold text-slate-900">{inr(plan.price)}</span>
                </div>
                <p className="mt-0.5 text-right text-[12px] text-slate-500">
                  {plan.durationMonths === 1 ? 'for 1 month' : `for ${plan.durationMonths} months`}
                </p>
                <ul className="mt-5 space-y-2 border-t border-slate-100 pt-5 text-[13px] text-slate-600">
                  <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> Your own company, branding and documents</li>
                  <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> Invite your whole team</li>
                  <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> Ready to use straight away</li>
                </ul>
              </>
            ) : (
              <p className="mt-3 text-[13px] text-slate-400">Choose a plan to see the total.</p>
            )}
            <p className="mt-5 flex items-start gap-1.5 border-t border-slate-100 pt-4 text-[12px] leading-5 text-slate-400">
              <ShieldCheck size={13} className="mt-px shrink-0" />
              Payment is handled by Razorpay. Card details never reach this site.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
