import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import {
  ArrowDown, ArrowUp, Ban, Check, CreditCard, FileText, Loader2, Plus, RotateCcw,
  ScrollText, Sparkles, Trash2, Undo2,
} from 'lucide-react';
import { orgProfileApi } from '../../api/orgProfile.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { cn } from '../../lib/cn.js';

/* Terms & Policies — the company's own terms and conditions, cancellation policy, payment
   terms, refund policy and any other policy it wants on its documents. Each policy says which
   documents print it: quotations, invoices (tax invoice and proforma) and booking vouchers.
   The text is plain: every line prints as one point. */

const DOCS = [
  { key: 'quotation', label: 'Quotation' },
  { key: 'invoice', label: 'Invoice & proforma' },
  { key: 'voucher', label: 'Booking voucher' },
];

// Starter wording, filled in when a policy is added so the company starts from something
// readable rather than a blank box. Deliberately general: a starting point to adapt, not legal
// advice; the card says so until the company edits it.
const PRESETS = [
  {
    kind: 'terms',
    title: 'Terms & Conditions',
    icon: ScrollText,
    tone: 'bg-brand-50 text-brand-700',
    about: 'General rules of booking with you: rates, ID, check-in, things outside your control.',
    showOn: { quotation: true, invoice: true, voucher: true },
    sample: [
      'All rates are per person unless stated otherwise and are subject to availability at the time of booking.',
      'Rates may change because of changes in taxes, fuel prices or government levies.',
      'Hotel check-in and check-out times are as per hotel policy; early check-in and late check-out depend on availability.',
      'Guests must carry a valid government photo ID for every traveller, including children.',
      'We are not responsible for delays or changes caused by weather, strikes, natural events or other circumstances beyond our control.',
      'Any service not used during the trip is non-refundable.',
    ],
  },
  {
    kind: 'cancellation',
    title: 'Cancellation Policy',
    icon: Ban,
    tone: 'bg-red-50 text-red-700',
    about: 'What a guest is charged for cancelling, by how many days before travel.',
    showOn: { quotation: true, invoice: true, voucher: true },
    sample: [
      'Cancellations must be sent to us in writing (email or WhatsApp).',
      '30 days or more before travel: 25% of the package cost is charged.',
      '15 to 29 days before travel: 50% of the package cost is charged.',
      '7 to 14 days before travel: 75% of the package cost is charged.',
      'Less than 7 days before travel, or no-show: 100% of the package cost is charged.',
      'Flight, train and ferry tickets follow the cancellation rules of the airline or operator.',
    ],
  },
  {
    kind: 'payment',
    title: 'Payment Terms',
    icon: CreditCard,
    tone: 'bg-emerald-50 text-emerald-700',
    about: 'Advance to confirm, when the balance is due, and how to pay.',
    showOn: { quotation: true, invoice: true, voucher: false },
    sample: [
      '50% advance payment is required to confirm the booking.',
      'The balance must be paid at least 15 days before the travel date.',
      'Bookings made within 15 days of travel require full payment at the time of booking.',
      'Payments can be made by bank transfer, UPI or card. Please share the payment reference after paying.',
    ],
  },
  {
    kind: 'refund',
    title: 'Refund Policy',
    icon: RotateCcw,
    tone: 'bg-amber-50 text-amber-700',
    about: 'How and when money is returned after a cancellation.',
    showOn: { quotation: true, invoice: true, voucher: false },
    sample: [
      'Refunds, after cancellation charges, are processed within 15 working days to the original payment method.',
      'Bank and payment-gateway charges are not refundable.',
      'No refund is given for unused services, missed sightseeing or early check-out.',
    ],
  },
];
const OTHER = {
  kind: 'other',
  title: 'Other policy',
  icon: FileText,
  tone: 'bg-slate-100 text-slate-700',
  about: 'Any other policy: visa, child, baggage, privacy… you name it.',
  showOn: { quotation: true, invoice: false, voucher: false },
  sample: [],
};
const presetFor = (kind) => PRESETS.find((p) => p.kind === kind) || OTHER;

const uid = () => 'tmp-' + Math.random().toString(36).slice(2, 10);
const toDraft = (list) => (list || []).map((p) => ({
  _key: p._id || uid(),
  _id: p._id,
  kind: p.kind || 'other',
  title: p.title || '',
  body: p.body || '',
  showOn: { quotation: !!p.showOn?.quotation, invoice: !!p.showOn?.invoice, voucher: !!p.showOn?.voucher },
}));
const strip = (draft) => draft.map(({ _key, ...p }) => p);
// Same rule the PDF uses: one point per non-empty line, list markers dropped.
const pointsOf = (body) => String(body || '')
  .split('\n')
  .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s+/, '').trim())
  .filter(Boolean);

export default function TermsPoliciesPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can, hasRole } = useAuth();
  const canEdit = hasRole('owner') || can('settings.edit');

  const profileQuery = useQuery({ queryKey: ['org-profile'], queryFn: orgProfileApi.get });
  const [draft, setDraft] = useState(null);
  const [baseline, setBaseline] = useState('[]');

  useEffect(() => {
    if (!profileQuery.data || draft) return;
    const d = toDraft(profileQuery.data.policies);
    setDraft(d);
    setBaseline(JSON.stringify(strip(d)));
  }, [profileQuery.data, draft]);

  const dirty = useMemo(() => draft && JSON.stringify(strip(draft)) !== baseline, [draft, baseline]);

  const saveMut = useMutation({
    mutationFn: (policies) => orgProfileApi.update({ policies }),
    onSuccess: (doc) => {
      qc.setQueryData(['org-profile'], doc);
      const d = toDraft(doc.policies);
      setDraft(d);
      setBaseline(JSON.stringify(strip(d)));
      toast.success('Terms & policies saved');
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Could not save'),
  });

  const save = () => {
    const missing = draft.find((p) => !p.title.trim() && p.body.trim());
    if (missing) return toast.error('Every policy needs a title');
    saveMut.mutate(strip(draft).map(({ _sample, ...p }) => p));
  };

  const update = (key, patch) => setDraft((d) => d.map((p) => (p._key === key ? { ...p, ...patch } : p)));
  const move = (i, dir) => setDraft((d) => {
    const next = [...d];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    return next;
  });
  const add = (preset) => {
    const key = uid();
    const isOther = preset.kind === 'other';
    setDraft((d) => [...d, {
      _key: key,
      kind: preset.kind,
      title: isOther ? '' : preset.title,
      body: preset.sample.join('\n'),
      showOn: { ...preset.showOn },
    }]);
    requestAnimationFrame(() => {
      const el = document.getElementById(`policy-${key}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      el?.querySelector(isOther ? 'input' : 'textarea')?.focus({ preventScroll: true });
    });
  };

  if (profileQuery.isError) {
    return <div className="p-6 text-sm text-red-600">Could not load your company settings.</div>;
  }
  if (profileQuery.isLoading || !draft) {
    return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>;
  }

  return (
    <div className="mx-auto max-w-6xl px-4 pt-4 pb-44 sm:px-6 sm:pt-5">
      <div className="mb-5">
        <h1 className="text-h1 text-slate-900">Terms &amp; policies</h1>
        <p className="mt-1 max-w-3xl text-[13px] text-slate-500">
          Write your policies once and they print on your documents automatically. Each line you write becomes
          one bullet point. Tick where each policy should appear.
        </p>
      </div>

      {/* Add a policy */}
      {canEdit && (
        <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {[...PRESETS, OTHER].map((p) => {
            const added = p.kind !== 'other' && draft.some((d) => d.kind === p.kind);
            const Icon = p.icon;
            return (
              <button
                key={p.kind}
                type="button"
                disabled={added}
                onClick={() => add(p)}
                className={cn(
                  'group flex flex-col gap-2 rounded-xl border p-3.5 text-left transition',
                  added
                    ? 'cursor-default border-slate-200 bg-slate-50'
                    : 'border-slate-200 bg-white hover:border-brand-300 hover:shadow-sm',
                )}
              >
                <div className="flex items-center gap-2">
                  <span className={cn('flex h-8 w-8 items-center justify-center rounded-lg', p.tone)}><Icon size={16} /></span>
                  <span className="ml-auto">
                    {added
                      ? <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-emerald-700"><Check size={13} /> Added</span>
                      : <span className="inline-flex items-center gap-1 text-[11.5px] font-medium text-brand-700"><Plus size={13} /> Add</span>}
                  </span>
                </div>
                <span className="text-[13.5px] font-semibold text-slate-900">{p.title}</span>
                <span className="text-[11.5px] leading-snug text-slate-500">{p.about}</span>
              </button>
            );
          })}
        </div>
      )}

      {draft.length === 0 && (
        <div className="card flex flex-col items-center gap-2 py-12 text-center">
          <ScrollText size={30} className="text-slate-300" />
          <p className="text-[14px] font-semibold text-slate-700">No policies yet</p>
          <p className="max-w-md text-[12.5px] text-slate-500">
            Pick a policy above. It opens with sample wording you can change to match your business.
          </p>
        </div>
      )}

      <div className="space-y-5">
        {draft.map((p, i) => (
          <PolicyCard
            key={p._key}
            p={p}
            index={i}
            count={draft.length}
            canEdit={canEdit}
            onChange={(patch) => update(p._key, patch)}
            onMove={(dir) => move(i, dir)}
            onDelete={async () => {
              const okay = !p.body.trim() || await confirm({
                title: `Delete "${p.title || 'this policy'}"?`,
                message: 'It stops printing on your documents once you save.',
                confirmLabel: 'Delete',
                danger: true,
              });
              if (okay) setDraft((d) => d.filter((x) => x._key !== p._key));
            }}
            confirm={confirm}
          />
        ))}
      </div>

      {draft.length > 0 && (
        <p className="mt-5 text-[12px] text-slate-500">
          On quotations these print after the terms on the{' '}
          <Link to="/settings/quotation-template" className="text-brand-700 underline">Quotation template</Link> page.
          Switching off &ldquo;Terms &amp; conditions&rdquo; in that page&rsquo;s Sections hides them on quotations.
        </p>
      )}

      {canEdit && dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-6xl items-center gap-3">
            <span className="text-[12.5px] text-slate-600">You have unsaved changes.</span>
            <div className="ml-auto flex gap-2">
              <button className="btn-secondary" onClick={() => setDraft(toDraft(JSON.parse(baseline)))}>Discard</button>
              <button className="btn-primary" disabled={saveMut.isPending} onClick={save}>
                {saveMut.isPending ? <Loader2 size={15} className="animate-spin" /> : null} Save changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function PolicyCard({ p, index, count, canEdit, onChange, onMove, onDelete, confirm }) {
  const preset = presetFor(p.kind);
  const Icon = preset.icon;
  const points = pointsOf(p.body);
  const isSample = preset.sample.length > 0 && p.body.trim() === preset.sample.join('\n');
  const printsNowhere = !DOCS.some((d) => p.showOn[d.key]);

  return (
    <div id={`policy-${p._key}`} className="card scroll-mt-20 overflow-hidden p-0">
      {/* Header: icon, title, order, delete */}
      <div className="flex items-center gap-3 border-b border-slate-100 bg-slate-50/60 px-4 py-3">
        <span className={cn('flex h-9 w-9 shrink-0 items-center justify-center rounded-lg', preset.tone)}><Icon size={17} /></span>
        <input
          className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 text-[15px] font-semibold text-slate-900 hover:border-slate-200 focus:border-brand-300 focus:bg-white focus:outline-none disabled:hover:border-transparent"
          value={p.title}
          maxLength={120}
          placeholder="Policy title, e.g. Visa Policy"
          disabled={!canEdit}
          onChange={(e) => onChange({ title: e.target.value })}
          aria-label="Policy title"
        />
        {canEdit && (
          <div className="flex shrink-0 items-center gap-0.5">
            <button className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
              disabled={index === 0} onClick={() => onMove(-1)} title="Move up" aria-label="Move up"><ArrowUp size={15} /></button>
            <button className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-30"
              disabled={index === count - 1} onClick={() => onMove(1)} title="Move down" aria-label="Move down"><ArrowDown size={15} /></button>
            <button className="rounded p-1.5 text-slate-400 hover:bg-white hover:text-red-600" onClick={onDelete} title="Delete" aria-label="Delete policy"><Trash2 size={15} /></button>
          </div>
        )}
      </div>

      {/* Where it prints */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-2.5">
        <span className="mr-1 text-[12px] font-medium text-slate-500">Prints on</span>
        {DOCS.map((d) => {
          const on = !!p.showOn[d.key];
          return (
            <button
              key={d.key}
              type="button"
              disabled={!canEdit}
              onClick={() => onChange({ showOn: { ...p.showOn, [d.key]: !on } })}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[12.5px] font-medium transition',
                on ? 'border-brand-200 bg-brand-50 text-brand-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300',
              )}
              aria-pressed={on}
            >
              {on ? <Check size={13} /> : <Plus size={13} />} {d.label}
            </button>
          );
        })}
        {printsNowhere && <span className="text-[12px] text-amber-700">Not printed anywhere. Tick at least one.</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Editor */}
        <div className="p-4 lg:border-r lg:border-slate-100">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-semibold text-slate-700">Write your policy</span>
            <span className="text-[11.5px] text-slate-400">One point per line · {points.length} point{points.length === 1 ? '' : 's'}</span>
          </div>
          <p className="mb-2 text-[12px] text-slate-500">{preset.about}</p>
          <textarea
            className="input min-h-[220px] resize-y font-[inherit] text-[13px] leading-relaxed"
            rows={10}
            value={p.body}
            disabled={!canEdit}
            placeholder={preset.sample.length ? preset.sample.slice(0, 3).join('\n') : 'Write each point on its own line.\nPress Enter to start the next point.'}
            onChange={(e) => onChange({ body: e.target.value })}
          />
          {canEdit && (
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {preset.sample.length > 0 && !isSample && (
                <button
                  type="button"
                  className="btn-ghost text-[12.5px] text-brand-700"
                  onClick={async () => {
                    const okay = !p.body.trim() || await confirm({
                      title: 'Replace your text with the sample?',
                      message: 'What you have written in this policy is replaced.',
                      confirmLabel: 'Replace',
                    });
                    if (okay) onChange({ body: preset.sample.join('\n') });
                  }}
                ><Sparkles size={13} /> {p.body.trim() ? 'Use sample wording' : 'Insert sample wording'}</button>
              )}
              {p.body.trim() && (
                <button type="button" className="btn-ghost text-[12.5px] text-slate-500" onClick={() => onChange({ body: '' })}>
                  <Undo2 size={13} /> Clear
                </button>
              )}
            </div>
          )}
          {isSample && (
            <p className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] text-amber-900">
              This is sample wording. Change the numbers and rules to match your business before you save.
            </p>
          )}
        </div>

        {/* Preview */}
        <div className="bg-slate-50/50 p-4">
          <span className="mb-2 block text-[12.5px] font-semibold text-slate-700">How it prints</span>
          <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-xs">
            <p className="mb-2 text-[12px] font-bold uppercase tracking-wide text-slate-900">{p.title || 'Policy title'}</p>
            {points.length ? (
              <ul className="list-disc space-y-1 pl-5 text-[12.5px] leading-relaxed text-slate-700">
                {points.map((pt, k) => <li key={k}>{pt}</li>)}
              </ul>
            ) : (
              <p className="text-[12.5px] italic text-slate-400">Your points appear here as you type.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
