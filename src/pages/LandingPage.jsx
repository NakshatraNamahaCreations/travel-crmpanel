import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Compass, ArrowRight, Check, FileText, MessageCircle, Wallet,
  Users, BedDouble, BarChart3, ShieldCheck, Loader2,
} from 'lucide-react';
import { publicApi } from '../api/public.js';
import { cn } from '../lib/cn.js';

const inr = (n) => `₹${Number(n || 0).toLocaleString('en-IN')}`;

// What the CRM actually does, in the words an agency owner would use about their own day.
const FEATURES = [
  { icon: FileText, title: 'Quotations that look the part', text: 'Build a package once and send a branded PDF — your logo, your colours, your terms.' },
  { icon: MessageCircle, title: 'WhatsApp on its own', text: 'Enquiry acknowledged, quotation sent, payment receipt, trip confirmed — each goes out as it happens.' },
  { icon: Wallet, title: 'Money in one place', text: 'Instalments, receipts, proforma and GST invoices, supplier payments and a ledger that ties out.' },
  { icon: BedDouble, title: 'Your own rate sheets', text: 'Hotels, transport and activities with seasonal pricing, so a quote takes minutes instead of a spreadsheet.' },
  { icon: Users, title: 'A team that stays in its lane', text: 'Sales, operations and accounts each see their own work, with permissions you set per role.' },
  { icon: BarChart3, title: 'Numbers you can act on', text: 'Where enquiries come from, what converts, who is following up and what is still unpaid.' },
];

function PlanCard({ plan, featured }) {
  const perMonth = plan.durationMonths > 1 ? Math.round(plan.price / plan.durationMonths) : null;
  return (
    <div
      className={cn(
        'relative flex flex-col rounded-2xl border bg-white p-6 transition',
        featured
          ? 'border-brand-500 shadow-xl ring-1 ring-brand-500/10 sm:-my-2 sm:py-8'
          : 'border-slate-200 shadow-sm hover:border-slate-300'
      )}
    >
      {featured && (
        <span className="absolute -top-3 left-6 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-white">
          Most chosen
        </span>
      )}
      <h3 className="text-lg font-semibold text-slate-900">{plan.name}</h3>
      {plan.description && <p className="mt-1 text-[13px] leading-5 text-slate-500">{plan.description}</p>}

      <div className="mt-5 flex items-end gap-1.5">
        <span className="text-3xl font-bold tracking-tight text-slate-900">{inr(plan.price)}</span>
        <span className="pb-1 text-[13px] text-slate-500">
          / {plan.durationMonths === 1 ? 'month' : `${plan.durationMonths} months`}
        </span>
      </div>
      {perMonth && <p className="mt-0.5 text-xs text-slate-400">about {inr(perMonth)} a month</p>}

      <ul className="mt-5 space-y-2 text-[13px] text-slate-600">
        <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> Unlimited trips and quotations</li>
        <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> Your branding on every document</li>
        <li className="flex gap-2"><Check size={15} className="mt-px shrink-0 text-brand-600" /> WhatsApp messages to guests</li>
        <li className="flex gap-2">
          <Check size={15} className="mt-px shrink-0 text-brand-600" />
          {plan.moduleCount ? `${plan.moduleCount} modules included` : 'Every module included'}
        </li>
      </ul>

      <Link
        to={`/signup?plan=${plan._id}`}
        className={cn(
          'mt-6 flex items-center justify-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-semibold transition',
          featured
            ? 'bg-brand-600 text-white hover:bg-brand-700'
            : 'border border-slate-200 text-slate-700 hover:border-brand-300 hover:text-brand-700'
        )}
      >
        Start with {plan.name} <ArrowRight size={15} />
      </Link>
    </div>
  );
}

/**
 * The page a visitor lands on.
 *
 * Until now the CRM answered the front door with a login box, which only works for people who
 * already have an account — an agency that heard about it had nowhere to read what it does or
 * to sign itself up. This is that page: what it does, what it costs, and a way in.
 */
export default function LandingPage() {
  const { data: plans, isLoading } = useQuery({
    queryKey: ['public-plans'],
    queryFn: publicApi.plans,
    staleTime: 300_000,
  });

  // The middle plan reads as the recommendation on a three-up price list; with two or fewer
  // there is no middle to point at.
  const featuredIndex = plans && plans.length >= 3 ? Math.floor((plans.length - 1) / 2) : -1;

  return (
    <div className="min-h-screen bg-white">
      {/* ---- top bar ---- */}
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/85 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-5">
          <div className="flex items-center gap-2">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-white">
              <Compass size={19} />
            </span>
            <span className="text-[15px] font-bold tracking-tight text-slate-900">Travel CRM</span>
          </div>
          <nav className="flex items-center gap-1.5">
            <a href="#features" className="hidden rounded-lg px-3 py-2 text-[13.5px] font-medium text-slate-600 hover:text-slate-900 sm:block">Features</a>
            <a href="#pricing" className="hidden rounded-lg px-3 py-2 text-[13.5px] font-medium text-slate-600 hover:text-slate-900 sm:block">Pricing</a>
            <Link to="/login" className="rounded-lg px-3 py-2 text-[13.5px] font-medium text-slate-600 hover:text-slate-900">Sign in</Link>
            <Link to="/signup" className="rounded-xl bg-brand-600 px-4 py-2 text-[13.5px] font-semibold text-white transition hover:bg-brand-700">
              Create company
            </Link>
          </nav>
        </div>
      </header>

      {/* ---- hero ---- */}
      <section className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute inset-0">
          <div className="absolute -top-28 left-1/2 h-[26rem] w-[46rem] -translate-x-1/2 rounded-full bg-brand-100/60 blur-3xl" />
          <div className="absolute right-[12%] top-24 h-56 w-56 rounded-full bg-sand-100/70 blur-3xl" />
        </div>

        <div className="relative mx-auto max-w-4xl px-5 pb-16 pt-20 text-center sm:pt-24">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-[12px] font-medium text-brand-700">
            <ShieldCheck size={13} /> Built for travel agencies
          </span>
          <h1 className="mt-5 text-[2.1rem] font-bold leading-[1.12] tracking-tight text-slate-900 sm:text-5xl">
            Run the whole trip
            <span className="block text-brand-600">from enquiry to final payment</span>
          </h1>
          <p className="mx-auto mt-5 max-w-2xl text-[15px] leading-7 text-slate-600">
            Quotations, bookings, hotel and transport rates, instalments, invoices and the
            WhatsApp messages in between — in one place, under your own brand.
          </p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link to="/signup" className="flex w-full items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-brand-600/20 transition hover:bg-brand-700 sm:w-auto">
              Create your company <ArrowRight size={16} />
            </Link>
            <a href="#pricing" className="flex w-full items-center justify-center rounded-xl border border-slate-200 px-6 py-3 text-sm font-semibold text-slate-700 transition hover:border-slate-300 sm:w-auto">
              See pricing
            </a>
          </div>
          <p className="mt-4 text-[12.5px] text-slate-400">Your company is created once the plan is paid for.</p>
        </div>
      </section>

      {/* ---- features ---- */}
      <section id="features" className="border-t border-slate-100 bg-slate-50/60 py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Everything an agency does in a day
            </h2>
            <p className="mt-3 text-[15px] leading-7 text-slate-600">
              Not a general CRM with travel bolted on. Packages, room nights, pax, seasons and
              instalments are what it is made of.
            </p>
          </div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((f) => (
              <div key={f.title} className="rounded-2xl border border-slate-200 bg-white p-6 transition hover:border-brand-200 hover:shadow-md">
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
                  <f.icon size={19} />
                </span>
                <h3 className="mt-4 text-[15px] font-semibold text-slate-900">{f.title}</h3>
                <p className="mt-1.5 text-[13.5px] leading-6 text-slate-600">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ---- pricing ---- */}
      <section id="pricing" className="py-20">
        <div className="mx-auto max-w-6xl px-5">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">Simple pricing</h2>
            <p className="mt-3 text-[15px] leading-7 text-slate-600">
              Pick a plan, pay for it, and your company is ready to use straight away.
            </p>
          </div>

          {isLoading ? (
            <div className="mt-12 flex items-center justify-center gap-2 text-sm text-slate-400">
              <Loader2 size={16} className="animate-spin" /> Loading plans…
            </div>
          ) : !plans?.length ? (
            <div className="mx-auto mt-12 max-w-md rounded-2xl border border-slate-200 bg-slate-50 p-8 text-center">
              <p className="text-sm font-medium text-slate-600">Plans are being set up.</p>
              <p className="mt-1 text-[13px] text-slate-500">
                Please <Link to="/login" className="font-medium text-brand-600 hover:underline">sign in</Link> if
                you already have an account, or check back shortly.
              </p>
            </div>
          ) : (
            <div className={cn('mx-auto mt-12 grid gap-6', plans.length === 1 ? 'max-w-sm' : plans.length === 2 ? 'max-w-3xl sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3')}>
              {plans.map((p, i) => <PlanCard key={p._id} plan={p} featured={i === featuredIndex} />)}
            </div>
          )}

          <p className="mt-8 text-center text-[12.5px] text-slate-400">
            Prices exclude GST. Already a customer?{' '}
            <Link to="/login" className="font-medium text-brand-600 hover:underline">Sign in</Link>.
          </p>
        </div>
      </section>

      {/* ---- closing ---- */}
      <section className="border-t border-slate-100 bg-ink-900 py-16 text-center">
        <div className="mx-auto max-w-2xl px-5">
          <h2 className="text-2xl font-bold tracking-tight text-white sm:text-3xl">Ready when you are</h2>
          <p className="mt-3 text-[15px] leading-7 text-brand-100/80">
            Create your company, invite your team, and send the first quotation today.
          </p>
          <Link to="/signup" className="mt-7 inline-flex items-center gap-1.5 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-ink-900 transition hover:bg-brand-50">
            Create your company <ArrowRight size={16} />
          </Link>
        </div>
      </section>

      <footer className="border-t border-slate-100 py-7">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-5 text-[12.5px] text-slate-400 sm:flex-row">
          <span>&copy; {new Date().getFullYear()} Travel CRM</span>
          <Link to="/login" className="hover:text-slate-600">Sign in</Link>
        </div>
      </footer>
    </div>
  );
}
