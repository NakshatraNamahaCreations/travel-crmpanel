import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';

/**
 * The hosted enquiry form a travel agency can share anywhere — Instagram bio, WhatsApp, a
 * printed QR code — when they have no website form of their own to post from.
 *
 * Public: no login, no app chrome. The token in the URL is what identifies the company, the
 * same token the tracking script uses, so a lead from here arrives attributed exactly like one
 * from the agency's own site.
 *
 * Uses plain fetch rather than the shared axios client on purpose. That client attaches
 * whatever bearer token is in localStorage and redirects to /login on a 401 — neither belongs
 * on a page strangers open, and a customer bounced to a staff login screen mid-enquiry is a
 * lost booking.
 */

const API = import.meta.env.VITE_API_URL || '/api';

const todayPlus = (days) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

export default function EnquiryFormPage() {
  const { token } = useParams();
  const [config, setConfig] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');
  const [done, setDone] = useState(null);

  const [form, setForm] = useState({
    name: '', phone: '', email: '',
    destination: '', startDate: todayPlus(30), nights: 4, adults: 2, children: 0,
    message: '',
  });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  // Captured once on mount: the campaign tags on this very link. A shared form URL carrying
  // ?utm_source=ig is how a lead from an Instagram story gets credited to it.
  const landing = useMemo(() => ({
    url: typeof window === 'undefined' ? '' : window.location.href,
    referrer: typeof document === 'undefined' ? '' : document.referrer,
  }), []);

  useEffect(() => {
    let alive = true;
    fetch(`${API}/public/form/${token}`)
      .then(async (r) => {
        const body = await r.json().catch(() => null);
        if (!r.ok) throw new Error(body?.message || 'This enquiry link is not valid.');
        return body.data;
      })
      .then((d) => { if (alive) setConfig(d); })
      .catch((e) => { if (alive) setLoadError(e.message); });
    return () => { alive = false; };
  }, [token]);

  useEffect(() => {
    if (config?.company) document.title = `Enquiry · ${config.company}`;
  }, [config]);

  const submit = async (e) => {
    e.preventDefault();
    setSendError('');
    const phoneDigits = form.phone.replace(/\D/g, '');
    if (!form.name.trim()) return setSendError('Please tell us your name.');
    if (phoneDigits.length < 10) return setSendError('Please enter a valid phone number.');

    setSending(true);
    try {
      const res = await fetch(`${API}/public/leads/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          nights: Number(form.nights) || 1,
          adults: Number(form.adults) || 1,
          formName: 'Enquiry form',
          url: landing.url,
          referrer: landing.referrer,
          conversionPage: typeof window === 'undefined' ? '' : window.location.pathname,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) throw new Error(body?.message || 'Something went wrong. Please try again.');
      setDone(body.data);
    } catch (err) {
      setSendError(err.message);
    } finally {
      setSending(false);
    }
  };

  const brand = config?.color || '#1e56d6';

  if (loadError) {
    return (
      <Shell>
        <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
          <p className="text-[15px] font-semibold text-red-800">This enquiry link is not valid</p>
          <p className="mt-1 text-[13px] text-red-700">{loadError}</p>
        </div>
      </Shell>
    );
  }

  if (!config) {
    return (
      <Shell>
        <div className="py-16 text-center text-[14px] text-slate-500">Loading…</div>
      </Shell>
    );
  }

  if (done) {
    return (
      <Shell brand={brand} config={config}>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-7 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full bg-emerald-600 text-2xl text-white">✓</div>
          <h2 className="text-[19px] font-semibold text-slate-900">Thank you, {form.name.split(' ')[0]}!</h2>
          <p className="mx-auto mt-2 max-w-sm text-[13.5px] leading-relaxed text-slate-700">
            We have your enquiry{done.queryNumber ? <> (reference <b>#{String(done.queryNumber).padStart(4, '0')}</b>)</> : null}.
            Someone from our team will call you shortly on <b>{form.phone}</b>.
          </p>
          {config.phone && (
            <p className="mt-3 text-[13px] text-slate-600">
              Need us sooner? Call <a href={`tel:${config.phone}`} className="font-semibold" style={{ color: brand }}>{config.phone}</a>
            </p>
          )}
        </div>
      </Shell>
    );
  }

  if (config.accepting === false) {
    return (
      <Shell brand={brand} config={config}>
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-6 text-center text-[14px] text-amber-900">
          We are not taking enquiries through this form at the moment.
          {config.phone && <> Please call <b>{config.phone}</b>.</>}
        </div>
      </Shell>
    );
  }

  return (
    <Shell brand={brand} config={config}>
      <form onSubmit={submit} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <h2 className="text-[17px] font-semibold text-slate-900">Plan my trip</h2>
        <p className="mt-0.5 text-[13px] text-slate-500">
          Fill this in and we will call you with a quote. It takes under a minute.
        </p>

        <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
          <Field label="Your name" required className="sm:col-span-2">
            <input className={INPUT} value={form.name} onChange={set('name')} placeholder="e.g. Priya Raghavan" required autoComplete="name" />
          </Field>

          <Field label="Phone / WhatsApp" required>
            <input className={INPUT} value={form.phone} onChange={set('phone')} placeholder="99437 40866" inputMode="tel" required autoComplete="tel" />
          </Field>

          <Field label="Email" hint="optional">
            <input className={INPUT} type="email" value={form.email} onChange={set('email')} placeholder="you@example.com" autoComplete="email" />
          </Field>

          <Field label="Where would you like to go?" className="sm:col-span-2">
            {config.destinations?.length ? (
              <select className={INPUT} value={form.destination} onChange={set('destination')}>
                <option value="">Not sure yet — suggest something</option>
                {config.destinations.map((d) => <option key={d} value={d}>{d}</option>)}
              </select>
            ) : (
              <input className={INPUT} value={form.destination} onChange={set('destination')} placeholder="e.g. Goa, Kashmir" />
            )}
          </Field>

          <Field label="Travelling from">
            <input className={INPUT} type="date" value={form.startDate} min={todayPlus(0)} onChange={set('startDate')} />
          </Field>

          <Field label="Nights">
            <input className={INPUT} type="number" min="1" max="60" value={form.nights} onChange={set('nights')} />
          </Field>

          <Field label="Adults">
            <input className={INPUT} type="number" min="1" max="50" value={form.adults} onChange={set('adults')} />
          </Field>

          <Field label="Children" hint="optional">
            <input className={INPUT} type="number" min="0" max="20" value={form.children} onChange={set('children')} />
          </Field>

          <Field label="Anything else we should know?" hint="optional" className="sm:col-span-2">
            <textarea className={INPUT} rows={3} value={form.message} onChange={set('message')} placeholder="Honeymoon, budget, places you have in mind…" />
          </Field>
        </div>

        {sendError && (
          <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] text-red-800">{sendError}</p>
        )}

        <button
          type="submit"
          disabled={sending}
          className="mt-5 w-full rounded-xl px-5 py-3 text-[15px] font-semibold text-white transition disabled:opacity-60"
          style={{ background: brand }}
        >
          {sending ? 'Sending…' : 'Send my enquiry'}
        </button>

        <p className="mt-3 text-center text-[11.5px] text-slate-400">
          We only use your number to answer this enquiry.
        </p>
      </form>
    </Shell>
  );
}

const INPUT = 'w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-[14px] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-slate-400 focus:ring-2 focus:ring-slate-200';

function Field({ label, hint, required, className = '', children }) {
  return (
    <label className={`flex flex-col gap-1.5 ${className}`}>
      <span className="text-[12.5px] font-medium text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-red-500">*</span>}
        {hint && <span className="ml-1 font-normal text-slate-400">({hint})</span>}
      </span>
      {children}
    </label>
  );
}

/** Plain wrapper with the company's own identity and none of the CRM's chrome — a customer
 *  should never see a staff navigation bar. */
function Shell({ brand = '#1e56d6', config, children }) {
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="h-1.5 w-full" style={{ background: brand }} />
      <div className="mx-auto w-full max-w-xl px-4 py-8 sm:py-12">
        {config && (
          <div className="mb-6 text-center">
            {config.logo
              ? <img src={config.logo} alt={config.company} className="mx-auto mb-3 h-12 object-contain" />
              : <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-full text-[18px] font-bold text-white" style={{ background: brand }}>
                {String(config.company || '?').charAt(0)}
              </div>}
            <h1 className="text-[20px] font-semibold text-slate-900">{config.company}</h1>
            {config.website && (
              <a href={config.website} className="mt-0.5 inline-block text-[12.5px] text-slate-500 hover:underline">
                {String(config.website).replace(/^https?:\/\//, '')}
              </a>
            )}
          </div>
        )}
        {children}
      </div>
    </div>
  );
}
