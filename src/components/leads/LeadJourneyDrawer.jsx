import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Check, Loader2, X } from 'lucide-react';
import { leadReportApi } from '../../api/leads.js';
import { channelMeta, UNASSIGNED_REASONS } from '../../config/leadChannels.js';
import ChannelBadge, { ChannelIcon } from './ChannelBadge.jsx';

const fmt = (d) => (d
  ? new Date(d).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
  : '');

/**
 * The full story of one lead: every visit that led up to the enquiry, then who it went to and
 * why.
 *
 * This is the panel that justifies storing a journey rather than a single source. A lead card
 * saying "Google Ads" is true and almost useless — what a manager needs to see is that the
 * person met you through an Instagram reel in October, read a blog post, and only then
 * searched your name on Google. Credit the last click alone and the reel looks worthless.
 */
export default function LeadJourneyDrawer({ leadId, onClose }) {
  const { data, isLoading, error } = useQuery({
    queryKey: ['lead-journey', leadId],
    queryFn: () => leadReportApi.journey(leadId),
    enabled: !!leadId,
  });

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  if (!leadId) return null;

  const guestName = data?.query?.guest?.name || 'This lead';
  const firstName = guestName.split(' ')[0];
  const meta = channelMeta(data?.channel);

  return (
    <>
      <div className="fixed inset-0 z-50 bg-slate-900/35" onClick={onClose} aria-hidden="true" />
      <aside
        className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[480px] flex-col bg-white shadow-2xl"
        role="dialog"
        aria-label="Lead journey"
      >
        <div className="flex items-start gap-3 border-b border-slate-200 px-5 py-4">
          <ChannelIcon channel={data?.channel} size="lg" />
          <div className="min-w-0 flex-1">
            <h2 className="truncate text-[17px] font-semibold text-slate-900">{guestName}</h2>
            <p className="mt-0.5 text-[12px] text-slate-500">
              {data?.query?.queryNumber ? `Trip #${String(data.query.queryNumber).padStart(4, '0')}` : ''}
              {data?.query?.statusLabel ? ` · ${data.query.statusLabel}` : ''}
            </p>
          </div>
          <button
            onClick={onClose}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-500 hover:bg-slate-200"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {isLoading && (
            <div className="flex items-center justify-center py-12 text-slate-500">
              <Loader2 size={18} className="mr-2 animate-spin" /> Loading the journey…
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-[13px] text-red-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>{error.response?.data?.message || error.message}</span>
            </div>
          )}

          {data && (
            <>
              <div className="rounded-xl bg-slate-50 p-3">
                <div className="text-[11.5px] text-slate-500">This lead is counted under</div>
                <div className="mt-1 text-[15px] font-semibold text-slate-900">
                  <ChannelBadge channel={data.channel} size="sm" />
                </div>
                {data.firstChannel && data.firstChannel !== data.lastChannel && (
                  <p className="mt-2 text-[12px] text-slate-600">
                    They first found you through <strong>{channelMeta(data.firstChannel).label}</strong> and
                    enquired after <strong>{channelMeta(data.lastChannel).label}</strong>. Switch the page to
                    First source to credit the start instead.
                  </p>
                )}
              </div>

              <h3 className="mb-3 mt-5 text-[14px] font-semibold text-slate-900">
                How {firstName} found you
              </h3>

              {!data.touches?.length ? (
                <p className="text-[13px] text-slate-500">
                  No website visits were recorded for this lead — it was either entered by an agent or arrived
                  before tracking was switched on.
                </p>
              ) : (
                <ol className="relative">
                  {data.touches.map((t, i) => (
                    <li key={i} className="relative grid grid-cols-[34px_1fr] gap-3 pb-4">
                      {i < data.touches.length && (
                        <span className="absolute left-4 top-[34px] bottom-0 w-0.5 bg-slate-200" aria-hidden="true" />
                      )}
                      <ChannelIcon channel={t.channel} size="md" className="z-10 h-[34px] w-[34px] rounded-full ring-4 ring-white" />
                      <div className="min-w-0">
                        <div className="text-[11px] text-slate-500">
                          {fmt(t.at)} · {t.channelLabel || channelMeta(t.channel).label}
                        </div>
                        <b className="block text-[13px] font-semibold text-slate-900">
                          {t.because || 'Visited the website'}
                        </b>
                        <p className="mt-0.5 text-[12.5px] text-slate-600">
                          {[t.campaign && `Campaign ${t.campaign}`, t.content && `Ad ${t.content}`,
                            t.term && `Keyword “${t.term}”`, t.landingPage && `Landed on ${t.landingPage}`]
                            .filter(Boolean).join(' · ') || 'No campaign details on this visit.'}
                        </p>
                      </div>
                    </li>
                  ))}

                  <li className="relative grid grid-cols-[34px_1fr] gap-3">
                    <span className="z-10 grid h-[34px] w-[34px] place-items-center rounded-full bg-white text-emerald-600 ring-1 ring-emerald-200">
                      <Check size={16} />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[11px] text-slate-500">Then</div>
                      {data.assignment?.assignedTo ? (
                        <>
                          <b className="block text-[13px] font-semibold text-slate-900">
                            Assigned to {data.assignment.assignedTo.name}
                          </b>
                          <p className="mt-0.5 text-[12.5px] text-slate-600">
                            {data.assignment.ruleLabel ? `${data.assignment.ruleLabel}. ` : ''}
                            {data.assignment.firstTouchAt
                              ? `First contacted ${fmt(data.assignment.firstTouchAt)}.`
                              : data.assignment.slaMinutes
                                ? `Target: first call within ${data.assignment.slaMinutes} minutes.`
                                : ''}
                          </p>
                        </>
                      ) : (
                        <>
                          <b className="block text-[13px] font-semibold text-slate-900">Not assigned automatically</b>
                          <p className="mt-0.5 text-[12.5px] text-slate-600">
                            {UNASSIGNED_REASONS[data.assignment?.unassignedReason]
                              || 'This lead was created before automatic assignment was in use.'}
                          </p>
                        </>
                      )}
                    </div>
                  </li>
                </ol>
              )}

              {data.assignment?.reasons?.length > 0 && (
                <div className="mt-4 rounded-xl bg-slate-50 p-3">
                  <div className="mb-1.5 text-[11.5px] font-semibold uppercase tracking-wide text-slate-500">
                    Why it went there
                  </div>
                  <ol className="list-decimal space-y-1 pl-4 text-[12.5px] text-slate-700">
                    {data.assignment.reasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ol>
                </div>
              )}

              {data.assignment?.escalations?.length > 0 && (
                <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
                  <div className="mb-1 font-semibold">Escalated</div>
                  {data.assignment.escalations.map((e, i) => (
                    <div key={i}>
                      {fmt(e.at)} — {e.kind === 'reassigned' ? 'moved on' : 'manager alerted'}
                      {e.to?.name ? ` to ${e.to.name}` : ''}{e.note ? `: ${e.note}` : ''}
                    </div>
                  ))}
                </div>
              )}

              {!data.tracked && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-[12.5px] text-amber-900">
                  <AlertTriangle size={15} className="mt-0.5 shrink-0" />
                  <span>
                    <b>Why is the source unknown?</b>{' '}
                    {data.formName
                      ? `The "${data.formName}" form is not sending tracking data.`
                      : 'Nothing identified this visit.'}{' '}
                    Fix it once on the Setup page and future leads will show their source.
                  </span>
                </div>
              )}

              {Object.keys(data.technical || {}).length > 0 && (
                <details className="mt-4 rounded-xl border border-slate-200">
                  <summary className="cursor-pointer px-3.5 py-2.5 text-[13px] font-medium text-slate-900">
                    Technical details (for the marketing team)
                  </summary>
                  <dl className="grid grid-cols-[130px_1fr] gap-x-3 gap-y-1 px-3.5 pb-3 font-mono text-[11px]">
                    {Object.entries(data.technical).map(([k, v]) => (
                      <div key={k} className="contents">
                        <dt className="truncate text-slate-500">{k}</dt>
                        <dd className="break-all text-slate-800">{v}</dd>
                      </div>
                    ))}
                  </dl>
                </details>
              )}

              <div className="mt-5 flex gap-2">
                <Link to={`/trips/${data.query._id}`} className="btn-primary" onClick={onClose}>
                  Open the full trip
                </Link>
              </div>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
