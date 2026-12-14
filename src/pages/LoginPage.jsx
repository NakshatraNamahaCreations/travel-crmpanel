import { useState, useEffect } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Compass, Mail, Lock, ArrowRight, Star, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../store/AuthContext.jsx';
import { authApi } from '../api/auth.js';
import { isOwnerArea } from '../api/client.js';
import { recentLogins, rememberLogin, forgetLogin, rememberMePref, setRememberMePref } from '../lib/recentLogins.js';

// Full-screen photos behind the sign-in page; each shows for 6 s with a slow zoom.
const SLIDES = [
  { url: 'https://images.unsplash.com/photo-1586500036706-41963de24d8b?w=1920&q=85', title: 'Bikini Beach', subtitle: 'Ari Atoll, Maldives' },
  { url: 'https://images.unsplash.com/photo-1488085061387-422e29b40080?w=1920&q=85', title: 'Above the Clouds', subtitle: 'Sunset flights worldwide' },
  { url: 'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1920&q=85', title: 'Alpine Lakes', subtitle: 'Dolomites, Italy' },
  { url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1920&q=85', title: 'Tropical Paradise', subtitle: 'Malé, Maldives' },
];

const LOCKOUT_MESSAGES = {
  suspended: 'Your organization is suspended. Please contact support.',
  expired: 'Your subscription has expired. Please contact support to renew.',
};

export default function LoginPage() {
  const { login, isAuthenticated, loading, user } = useAuth();
  const location  = useLocation();
  // "Remember me" fills in the last email used here (owner panel and CRM separately).
  const ownerLogin = location.pathname.startsWith('/owner');
  const [remember, setRemember] = useState(rememberMePref);
  // The last account used here is filled in; the browser's password manager fills the password.
  const [email, setEmail]       = useState(() => (rememberMePref() && recentLogins(ownerLogin)[0]?.email) || '');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSending, setForgotSending] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [slide, setSlide]       = useState(0);
  const [prevSlide, setPrevSlide] = useState(null);
  const navigate  = useNavigate();
  const from      = location.state?.from?.pathname || '/';
  // Where an account lands after signing in. The remembered page is only honoured when it
  // belongs to that account's area: a company user who signs in on the owner login (e.g. right
  // after the owner logged out of /owner/companies) must go to the CRM, not to an owner page
  // they can never open — and the owner never lands inside the tenant app.
  const destinationFor = (u) => {
    if (u?.role === 'owner') return isOwnerArea(from) && from !== '/owner/login' ? from : '/owner/companies';
    return isOwnerArea(from) || from === '/login' ? '/' : from;
  };
  const lockoutMsg = LOCKOUT_MESSAGES[new URLSearchParams(location.search).get('reason')];

  /* Auto-advance slides every 5 s */
  useEffect(() => {
    const t = setInterval(() => {
      setSlide((s) => {
        setPrevSlide(s);
        return (s + 1) % SLIDES.length;
      });
    }, 6000);
    return () => clearInterval(t);
  }, []);

  // Already signed in to THIS area — send them on. /owner/login reads the owner session, so an
  // agent signed in on another tab does not bounce the owner form back into the CRM.
  if (!loading && isAuthenticated) {
    return <Navigate to={destinationFor(user)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const u = await login({ email, password });
      setRememberMePref(remember);
      if (remember) rememberLogin({ email, name: u?.name, owner: u?.role === 'owner' });
      else forgetLogin(email);
      toast.success('Welcome back!');
      // The platform owner lands on the owner panel, never the tenant app.
      navigate(destinationFor(u), { replace: true });
    } catch (err) {
      toast.error(err.message || 'Login failed');
    } finally {
      setSubmitting(false);
    }
  };

  const goSlide = (i) => { setPrevSlide(slide); setSlide(i); };

  const submitForgot = async (e) => {
    e.preventDefault();
    setForgotSending(true);
    try {
      const r = await authApi.forgotPassword(forgotEmail.trim());
      toast.success(r.message || 'If an account exists for that email, a reset link has been sent.');
      setForgotOpen(false);
    } catch (err) {
      toast.error(err.message || 'Could not send the reset email');
    } finally {
      setForgotSending(false);
    }
  };

  return (
    <>
      {/* ── Animations (all respect "reduce motion") ── */}
      <style>{`
        @keyframes lxKenburns { 0% { transform: scale(1.04); } 100% { transform: scale(1.16) translate(-1.5%, -1%); } }
        @keyframes lxUp { from { opacity: 0; transform: translateY(22px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes lxCard { from { opacity: 0; transform: translateY(26px) scale(.97); } to { opacity: 1; transform: none; } }
        @keyframes lxLine { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes lxFloat { 0%,100% { transform: translateY(0); opacity: .35; } 50% { transform: translateY(-26px); opacity: .9; } }
        @keyframes lxShine { 0% { transform: translateX(-120%) skewX(-20deg); } 60%,100% { transform: translateX(260%) skewX(-20deg); } }
        @keyframes lxDash { to { stroke-dashoffset: -40; } }
        @keyframes lxProgress { from { transform: scaleX(0); } to { transform: scaleX(1); } }
        @keyframes lxGlow { 0%,100% { opacity: .45; } 50% { opacity: .8; } }
        .lx-bg { animation: lxKenburns 12s ease-out both; }
        .lx-up { animation: lxUp .8s cubic-bezier(.22,1,.36,1) both; }
        .lx-card { animation: lxCard .9s cubic-bezier(.22,1,.36,1) .15s both; }
        .lx-line { transform-origin: left; animation: lxLine 1.1s cubic-bezier(.22,1,.36,1) .5s both; }
        .lx-dot { animation: lxFloat var(--d,7s) ease-in-out var(--l,0s) infinite; }
        .lx-shine::after { content: ''; position: absolute; inset: 0; width: 40%; background: linear-gradient(90deg, transparent, rgba(255,255,255,.45), transparent); animation: lxShine 3.6s ease-in-out 1.2s infinite; }
        .lx-route { stroke-dasharray: 4 8; animation: lxDash 1.6s linear infinite; }
        .lx-progress { transform-origin: left; animation: lxProgress 6s linear both; }
        .lx-glow { animation: lxGlow 5s ease-in-out infinite; }
        .lx-input:focus { border-color: #d4aa48; box-shadow: 0 0 0 4px rgba(212,170,72,.18); }
        @media (prefers-reduced-motion: reduce) {
          .lx-bg, .lx-up, .lx-card, .lx-line, .lx-dot, .lx-shine::after, .lx-route, .lx-progress, .lx-glow { animation: none !important; }
        }
      `}</style>

      <div className="relative flex min-h-screen overflow-hidden bg-slate-950">
        {/* ══ Full-screen travel photos, cross-fading with a slow zoom ══ */}
        {SLIDES.map((s, i) => (
          <img
            key={i === slide ? `on-${slide}` : i}
            src={s.url}
            alt=""
            aria-hidden="true"
            className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1400ms] ${i === slide ? 'lx-bg opacity-100' : 'opacity-0'}`}
          />
        ))}
        {/* Dark veil: deep on the left for the text, lighter on the right */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#0f1115]/95 via-[#0f1115]/75 to-[#0f1115]/55" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f1115]/90 via-transparent to-[#0f1115]/40" />
        <div className="lx-glow pointer-events-none absolute -left-40 top-1/3 h-[420px] w-[420px] rounded-full bg-gold-500/20 blur-[120px]" />

        {/* Floating gold specks */}
        {[
          ['12%', '22%', '7s', '0s'], ['30%', '70%', '9s', '1.2s'], ['48%', '35%', '8s', '2.4s'],
          ['8%', '80%', '10s', '.6s'], ['40%', '12%', '6.5s', '3s'], ['55%', '82%', '8.5s', '1.8s'],
        ].map(([l, t, d, del], i) => (
          <span
            key={i}
            className="lx-dot pointer-events-none absolute h-1.5 w-1.5 rounded-full bg-gold-300 shadow-[0_0_12px_3px_rgba(249,132,70,.5)]"
            style={{ left: l, top: t, '--d': d, '--l': del }}
          />
        ))}

        {/* ══ LEFT: brand story (computer screens) ══ */}
        <div className="relative z-10 hidden flex-1 flex-col justify-between px-12 py-10 lg:flex xl:px-16">
          {/* Brand */}
          <div className="lx-up flex items-center gap-3" style={{ animationDelay: '.05s' }}>
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-gold shadow-lg shadow-black/40 ring-1 ring-gold-200/50">
              <Compass size={22} className="text-white" />
            </span>
            <div>
              <p className="font-display text-[19px] font-semibold leading-tight text-white">Travel CRM</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-300/90">Trips · Quotes · Bookings</p>
            </div>
          </div>

          {/* Headline + animated flight route */}
          <div className="max-w-xl">
            <svg viewBox="0 0 420 120" className="lx-up mb-6 h-24 w-[380px] overflow-visible" style={{ animationDelay: '.25s' }} aria-hidden="true">
              <path id="lx-flight" d="M6 104 C 120 10, 290 10, 410 70" fill="none" stroke="rgba(224,192,107,.55)" strokeWidth="1.6" className="lx-route" />
              <circle cx="6" cy="104" r="4.5" fill="#e0c06b" />
              <circle cx="410" cy="70" r="4.5" fill="none" stroke="#e0c06b" strokeWidth="1.6" />
              <g>
                <path d="M-9 -3 L9 0 L-9 3 L-5 0 Z M-3 0 L-7 -8 L-3 -8 L3 0 L-3 8 L-7 8 Z" fill="#fff" />
                <animateMotion dur="7s" repeatCount="indefinite" rotate="auto" keyPoints="0;1" keyTimes="0;1" calcMode="spline" keySplines=".45 0 .55 1">
                  <mpath href="#lx-flight" />
                </animateMotion>
              </g>
            </svg>

            <p className="lx-up mb-3 text-[11px] font-semibold uppercase tracking-[0.3em] text-gold-300" style={{ animationDelay: '.35s' }}>
              Your travel business, beautifully run
            </p>
            <h1 className="lx-up text-[46px] font-semibold leading-[1.08] text-white xl:text-[54px]" style={{ animationDelay: '.45s' }}>
              Every journey,<br />
              <span className="bg-gradient-to-r from-gold-200 via-gold-300 to-gold-500 bg-clip-text italic text-transparent">perfectly planned.</span>
            </h1>
            <div className="lx-line mt-6 h-px w-40 bg-gradient-to-r from-gold-400 to-transparent" />
            <p className="lx-up mt-6 max-w-md text-[15px] leading-relaxed text-slate-300" style={{ animationDelay: '.6s' }}>
              Leads, quotations, bookings, payments and your whole team — in one elegant place.
            </p>

            {/* Feature chips */}
            <div className="lx-up mt-8 flex flex-wrap gap-2.5" style={{ animationDelay: '.75s' }}>
              {['Instant lead capture', 'Beautiful quotations', 'Payments & invoices', 'Team assignment'].map((t) => (
                <span key={t} className="rounded-full border border-white/15 bg-white/[0.07] px-3.5 py-1.5 text-[12px] font-medium text-slate-200 backdrop-blur-sm">
                  <span className="mr-1.5 text-gold-300">✦</span>{t}
                </span>
              ))}
            </div>
          </div>

          {/* Destination caption + slide progress */}
          <div className="flex items-end justify-between gap-6">
            <div key={slide} className="lx-up">
              <div className="mb-1.5 flex items-center gap-1">
                {[...Array(5)].map((_, i) => <Star key={i} size={11} className="fill-gold-300 text-gold-300" />)}
                <span className="ml-1.5 text-[11px] text-slate-400">Featured destination</span>
              </div>
              <p className="font-display text-[24px] font-semibold text-white">{SLIDES[slide].title}</p>
              <p className="text-[13px] text-slate-400">{SLIDES[slide].subtitle}</p>
            </div>
            <div className="flex gap-2 pb-1.5">
              {SLIDES.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => goSlide(i)}
                  aria-label={`Show photo ${i + 1}`}
                  className="relative h-1 w-10 overflow-hidden rounded-full bg-white/20 transition hover:bg-white/35"
                >
                  {i === slide && <span key={`p-${slide}`} className="lx-progress absolute inset-0 rounded-full bg-gold-300" />}
                  {i < slide && <span className="absolute inset-0 rounded-full bg-white/50" />}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* ══ RIGHT: sign-in card ══ */}
        <div className="relative z-10 flex w-full flex-col items-center justify-center px-5 py-10 lg:w-[520px] lg:shrink-0 lg:px-10 xl:w-[560px]">
          {/* Phone brand */}
          <div className="lx-up mb-7 flex flex-col items-center lg:hidden">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gold shadow-lg shadow-black/40 ring-1 ring-gold-200/50">
              <Compass size={28} className="text-white" />
            </span>
            <p className="mt-3 font-display text-2xl font-semibold text-white">Travel CRM</p>
            <p className="text-[10px] font-semibold uppercase tracking-[0.28em] text-gold-300/90">Trips · Quotes · Bookings</p>
          </div>

          <div className="lx-card relative w-full max-w-[420px] rounded-[28px] border border-white/60 bg-white/[0.96] p-7 shadow-[0_30px_80px_-20px_rgba(0,0,0,.6)] backdrop-blur-xl sm:p-9">
            {/* Gold hairline along the top of the card */}
            <div className="absolute inset-x-10 top-0 h-[2px] rounded-full bg-gradient-to-r from-transparent via-gold-400 to-transparent" />

            {/* Heading */}
            <div className="lx-up mb-7" style={{ animationDelay: '.35s' }}>
              <p className="text-[10.5px] font-semibold uppercase tracking-[0.26em] text-gold-600">Welcome back</p>
              <h2 className="mt-1.5 font-display text-[30px] font-semibold leading-tight text-slate-900">Sign in to your account</h2>
              <p className="mt-1.5 text-[13.5px] text-slate-500">Manage bookings, quotes &amp; your team.</p>
            </div>

            {/* Suspended / expired lockout notice */}
            {lockoutMsg && (
              <div className="lx-up mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
                {lockoutMsg}
              </div>
            )}

            {/* Form. name / id / autoComplete let the browser offer to save the password and
                fill it in next time; the CRM itself never stores the password. */}
            <form onSubmit={handleSubmit} className="space-y-4" method="post" action="#" autoComplete="on">
              {/* Email */}
              <div className="lx-up group" style={{ animationDelay: '.45s' }}>
                <label htmlFor="login-email" className="mb-1.5 block text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                  Email address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-gold-500" />
                  <input
                    type="email"
                    id="login-email"
                    name="email"
                    autoComplete="username"
                    className="lx-input w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-4 text-[14px] text-slate-900 outline-none transition duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    required
                  />
                </div>
              </div>

              {/* Password */}
              <div className="lx-up group" style={{ animationDelay: '.55s' }}>
                <div className="mb-1.5 flex items-center justify-between">
                  <label htmlFor="login-password" className="block text-[11.5px] font-semibold uppercase tracking-wider text-slate-500">
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => { setForgotEmail(email); setForgotOpen(true); }}
                    className="text-[12px] font-semibold text-gold-600 transition hover:text-gold-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 transition group-focus-within:text-gold-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    id="login-password"
                    name="password"
                    autoComplete="current-password"
                    className="lx-input w-full rounded-xl border border-slate-200 bg-slate-50/70 py-3 pl-10 pr-11 text-[14px] text-slate-900 outline-none transition duration-200 placeholder:text-slate-400 hover:border-slate-300 focus:bg-white"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 transition hover:text-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold-300"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <label className="lx-up flex cursor-pointer select-none items-center gap-2.5 text-[13px] text-slate-600" style={{ animationDelay: '.65s' }}>
                <input
                  type="checkbox"
                  className="h-4 w-4 rounded border-slate-300 accent-brand-500 focus:ring-gold-300"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                />
                Remember me on this device
              </label>

              {/* Submit */}
              <div className="lx-up pt-1" style={{ animationDelay: '.75s' }}>
                <button
                  type="submit"
                  disabled={submitting}
                  className="lx-shine group relative flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-gold py-3.5 text-[14px] font-semibold tracking-wide text-white shadow-lg shadow-gold-600/40 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-xl hover:shadow-gold-600/40 hover:brightness-105 active:translate-y-0 disabled:opacity-70 disabled:hover:translate-y-0"
                >
                  {submitting ? (
                    <span className="relative flex items-center gap-2">
                      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                      </svg>
                      Signing in…
                    </span>
                  ) : (
                    <span className="relative flex items-center gap-2">
                      Sign in <ArrowRight size={16} className="transition-transform duration-200 group-hover:translate-x-1" />
                    </span>
                  )}
                </button>
              </div>
            </form>

            {/* Trust line */}
            <div className="lx-up mt-6 flex items-center justify-center gap-2 text-[11.5px] text-slate-400" style={{ animationDelay: '.85s' }}>
              <Lock size={12} className="text-gold-500" /> Secure, encrypted sign-in
            </div>
          </div>

          {/* Footer */}
          <div className="lx-up mt-7 text-center" style={{ animationDelay: '1s' }}>
            <p className="text-[11px] text-slate-400">© 2026 Travel CRM · Tours, Transfers &amp; Stays</p>
            <p className="mt-1 text-[10.5px] text-slate-500">
              Developed by <span className="font-semibold text-gold-300">NNC Digital</span>
            </p>
          </div>
        </div>
      </div>

      {/* Forgot password */}
      {forgotOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm" onClick={() => setForgotOpen(false)}>
          <div className="lx-card relative w-full max-w-sm overflow-hidden rounded-2xl bg-white p-6 shadow-2xl" style={{ animationDelay: '0s' }} onClick={(e) => e.stopPropagation()}>
            <div className="absolute inset-x-8 top-0 h-[2px] bg-gradient-to-r from-transparent via-gold-400 to-transparent" />
            <h3 className="font-display text-lg font-semibold text-slate-900">Reset your password</h3>
            <p className="mt-1 text-xs text-slate-500">
              Enter your account email and we&apos;ll send you a link to choose a new password.
            </p>
            <form onSubmit={submitForgot} className="mt-4 space-y-3">
              <input
                type="email"
                required
                autoFocus
                value={forgotEmail}
                onChange={(e) => setForgotEmail(e.target.value)}
                placeholder="you@company.com"
                className="lx-input w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm outline-none"
              />
              <div className="flex justify-end gap-2 pt-1">
                <button type="button" onClick={() => setForgotOpen(false)} className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50">
                  Cancel
                </button>
                <button type="submit" disabled={forgotSending || !forgotEmail.trim()} className="rounded-xl bg-gold px-4 py-2 text-sm font-semibold text-white shadow-sm hover:brightness-105 disabled:opacity-60">
                  {forgotSending ? 'Sending…' : 'Send reset link'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
