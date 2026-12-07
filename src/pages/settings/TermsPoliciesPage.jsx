import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { ArrowDown, ArrowUp, FileText, Loader2, Plus, Trash2 } from 'lucide-react';
import { orgProfileApi } from '../../api/orgProfile.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';

/* Terms & Policies — the company's own terms and conditions, cancellation policy, payment
   terms, refund policy and any other policy it wants on its documents. Each policy says which
   documents print it: quotations, invoices (tax invoice and proforma) and booking vouchers.
   The text is plain: every line prints as one point. */

const DOCS = [
  { key: 'quotation', label: 'Quotations' },
  { key: 'invoice', label: 'Invoices & proforma' },
  { key: 'voucher', label: 'Booking vouchers' },
];

// Starter wording a company can insert and then edit. Deliberately general: it is a starting
// point to adapt, not legal advice, and nothing is inserted unless the company asks for it.
const PRESETS = [
  {
    kind: 'terms',
    title: 'Terms & Conditions',
    showOn: { quotation: true, invoice: true, voucher: true },
    sample: [
      'All rates are per person unless stated otherwise and are subject to availability at the time of booking.',
      'Rates may change because of changes in taxes, fuel prices or government levies.',
      'Hotel check-in and check-out times are as per hotel policy; early check-in and late check-out depend on availability.',
      'Guests must carry a valid government photo ID for every traveller, including children.',
      'The company is not responsible for delays or changes caused by weather, strikes, natural events or other circumstances beyond its control.',
      'Any service not used during the trip is non-refundable.',
    ],
  },
  {
    kind: 'cancellation',
    title: 'Cancellation Policy',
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
    showOn: { quotation: true, invoice: true, voucher: false },
    sample: [
      'Refunds, after cancellation charges, are processed within 15 working days to the original payment method.',
      'Bank and payment-gateway charges are not refundable.',
      'No refund is given for unused services, missed sightseeing or early check-out.',
    ],
  },
];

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
    saveMut.mutate(strip(draft).map(({ _id, ...p }) => (_id ? { _id, ...p } : p)));
  };

  const update = (key, patch) => setDraft((d) => d.map((p) => (p._key === key ? { ...p, ...patch } : p)));
  const move = (i, dir) => setDraft((d) => {
    const next = [...d];
    [next[i], next[i + dir]] = [next[i + dir], next[i]];
    return next;
  });
  const add = (preset) => {
    const key = uid();
    setDraft((d) => [...d, {
      _key: key,
      kind: preset?.kind || 'other',
      title: preset?.title || '',
      body: '',
      showOn: preset?.showOn || { quotation: true, invoice: false, voucher: false },
    }]);
    requestAnimationFrame(() => {
      const el = document.getElementById(`policy-${key}`);
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      el?.querySelector(preset ? 'textarea' : 'input')?.focus({ preventScroll: true });
    });
  };

  if (profileQuery.isLoading || !draft) {
    return <div className="flex items-center gap-2 p-6 text-sm text-slate-500"><Loader2 size={16} className="animate-spin" /> Loading…</div>;
  }
  if (profileQuery.isError) {
    return <div className="p-6 text-sm text-red-600">Could not load your company settings.</div>;
  }

  const missingPresets = PRESETS.filter((p) => !draft.some((d) => d.kind === p.kind));

  return (
    <div className="mx-auto max-w-4xl px-4 pt-4 pb-44 sm:px-6 sm:pt-5">
      <div className="mb-5">
        <h1 className="text-h1 text-slate-900">Terms &amp; policies</h1>
        <p className="mt-1 text-[13px] text-slate-500">
          Your terms and conditions, cancellation policy, payment terms and any other policy. Choose which
          documents print each one. Write one point per line.
        </p>
      </div>

      {canEdit && (
        <div className="card mb-5">
          <p className="mb-2.5 text-[12.5px] font-medium text-slate-700">Add a policy</p>
          <div className="flex flex-wrap gap-2">
            {missingPresets.map((p) => (
              <button key={p.kind} className="btn-secondary" onClick={() => add(p)}>
                <Plus size={14} /> {p.title}
              </button>
            ))}
            <button className="btn-secondary" onClick={() => add(null)}>
              <Plus size={14} /> Other policy
            </button>
          </div>
        </div>
      )}

      {draft.length === 0 && (
        <div className="card flex flex-col items-center gap-2 py-10 text-center">
          <FileText size={28} className="text-slate-300" />
          <p className="text-[13.5px] font-medium text-slate-700">No policies yet</p>
          <p className="max-w-md text-[12.5px] text-slate-500">
            Add your terms and conditions, cancellation policy and payment terms above. They print on your
            quotations, invoices and vouchers as you choose.
          </p>
        </div>
      )}

      <div className="space-y-4">
        {draft.map((p, i) => {
          const preset = PRESETS.find((x) => x.kind === p.kind);
          const lines = p.body.split('\n').filter((l) => l.trim()).length;
          return (
            <div key={p._key} id={`policy-${p._key}`} className="card">
              <div className="flex items-start gap-2">
                <label className="min-w-0 flex-1">
                  <span className="label">Title</span>
                  <input
                    className="input"
                    value={p.title}
                    maxLength={120}
                    placeholder="e.g. Visa Policy"
                    disabled={!canEdit}
                    onChange={(e) => update(p._key, { title: e.target.value })}
                  />
                </label>
                {canEdit && (
                  <>
                    <div className="flex shrink-0 flex-col gap-0.5 pt-6">
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === 0} onClick={() => move(i, -1)} aria-label="Move up"><ArrowUp size={13} /></button>
                      <button className="rounded p-0.5 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                        disabled={i === draft.length - 1} onClick={() => move(i, 1)} aria-label="Move down"><ArrowDown size={13} /></button>
                    </div>
                    <button
                      className="shrink-0 rounded p-1 pt-6 text-slate-400 hover:text-red-600"
                      aria-label="Delete policy"
                      onClick={async () => {
                        const okay = !p.body.trim() || await confirm({
                          title: `Delete "${p.title || 'this policy'}"?`,
                          message: 'It stops printing on your documents once you save.',
                          confirmLabel: 'Delete',
                          danger: true,
                        });
                        if (okay) setDraft((d) => d.filter((x) => x._key !== p._key));
                      }}
                    ><Trash2 size={15} /></button>
                  </>
                )}
              </div>

              <label className="mt-3 block">
                <span className="label">
                  Text <span className="label-optional">one point per line{lines ? ` · ${lines} point${lines === 1 ? '' : 's'}` : ''}</span>
                </span>
                <textarea
                  className="input min-h-[150px] resize-y font-[inherit] leading-relaxed"
                  rows={7}
                  value={p.body}
                  disabled={!canEdit}
                  placeholder={preset ? preset.sample.slice(0, 2).join('\n') : 'Write each point on its own line.'}
                  onChange={(e) => update(p._key, { body: e.target.value })}
                />
              </label>
              {canEdit && preset && !p.body.trim() && (
                <button
                  className="btn-ghost mt-1 text-[12.5px] text-brand-700"
                  onClick={() => update(p._key, { body: preset.sample.join('\n') })}
                >Insert sample wording</button>
              )}
              {canEdit && preset && !p.body.trim() && (
                <span className="ml-1 text-[11.5px] text-slate-500">General wording to adapt to your business before you save.</span>
              )}

              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-slate-100 pt-3">
                <span className="text-[12px] font-medium text-slate-600">Print on</span>
                {DOCS.map((d) => (
                  <label key={d.key} className="flex items-center gap-1.5 text-[13px] text-slate-700">
                    <input
                      type="checkbox"
                      className="h-4 w-4 rounded border-slate-300"
                      checked={!!p.showOn[d.key]}
                      disabled={!canEdit}
                      onChange={(e) => update(p._key, { showOn: { ...p.showOn, [d.key]: e.target.checked } })}
                    />
                    {d.label}
                  </label>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <p className="mt-5 text-[12px] text-slate-500">
        Quotations print these after the terms on the{' '}
        <Link to="/settings/quotation-template" className="text-brand-700 underline">Quotation template</Link> page.
        Switching off &ldquo;Terms &amp; conditions&rdquo; under that page&rsquo;s Sections hides both on quotations.
      </p>

      {canEdit && dirty && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="mx-auto flex max-w-4xl items-center gap-3">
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
