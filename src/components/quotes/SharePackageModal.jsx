import { saveDocument, tripRef } from '../../lib/pdfFallback.js';
import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { MessageCircle, Mail, Copy, Download, Send, FileText, Loader2, Lock, User } from 'lucide-react';
import { quotesApi } from '../../api/quotes.js';
import { usersApi } from '../../api/masterData.js';
import { company } from '../../config/company.js';
import { cn } from '../../lib/cn.js';
import {
  buildWhatsAppText, whatsappToHtml, buildEmailHtml, emailHtmlToWordDoc,
  buildTeamWhatsAppText, buildTeamEmailHtml,
} from '../../lib/shareContent.js';

function Toggle({ checked, onChange, label }) {
  return (
    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-slate-600">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="h-3.5 w-3.5 rounded border-slate-300 text-brand-600" />
      {label}
    </label>
  );
}

// Pick a team member (fills their number / email) or type one in.
function TeamRecipient({ users, onPick, value, onChange, placeholder, type, grow = false }) {
  return (
    <div className={cn('flex min-w-0 items-center gap-2', grow ? 'flex-1' : '')}>
      <select
        className="input w-44 shrink-0 py-1.5 text-xs"
        defaultValue=""
        onChange={(e) => onPick(e.target.value)}
        aria-label="Team member"
      >
        <option value="" disabled>Choose team member…</option>
        {users.filter((u) => u.isActive !== false).map((u) => (
          <option key={u._id} value={u._id}>{u.name}{u.role ? ` (${u.role})` : ''}</option>
        ))}
      </select>
      <input
        type={type}
        className="input min-w-[180px] flex-1 py-1.5 text-xs"
        placeholder={placeholder}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}

const htmlToPlain = (html) => html.replace(/<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/\s+\n/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();

async function copyRichHtml(html) {
  try {
    if (window.ClipboardItem && navigator.clipboard?.write) {
      await navigator.clipboard.write([
        new window.ClipboardItem({
          'text/html': new Blob([html], { type: 'text/html' }),
          'text/plain': new Blob([htmlToPlain(html)], { type: 'text/plain' }),
        }),
      ]);
    } else {
      await navigator.clipboard.writeText(htmlToPlain(html));
    }
    toast.success('Copied to clipboard');
  } catch {
    toast.error('Copy failed — your browser blocked clipboard access');
  }
}

const downloadBlob = (blob, filename) => saveDocument(blob, filename);

export default function SharePackageModal({ quoteId, open, onClose }) {
  const [tab, setTab] = useState('whatsapp');
  // Who the message is for. Customer: the trip without any amounts. Sales team: the internal
  // brief with costing, profit and the day-wise plan, sent only to a team member.
  const [audience, setAudience] = useState('customer');
  const team = audience === 'team';
  const [wa, setWa] = useState({ hideTotalPrice: true, includeItinerary: false, attachPdf: false });
  const [em, setEm] = useState({ removeItinerary: false, removeTerms: false, removeTransports: false, attachPdf: false, hidePrices: true });
  const [teamPhone, setTeamPhone] = useState('');
  const [teamEmail, setTeamEmail] = useState('');
  const [pdfBusy, setPdfBusy] = useState(false);
  const [toEmail, setToEmail] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [waApiBusy, setWaApiBusy] = useState(false);

  const { data: q, isLoading } = useQuery({
    queryKey: ['quote', quoteId, 'share'],
    queryFn: () => quotesApi.get(quoteId),
    enabled: open && !!quoteId,
  });

  const { data: waStatus } = useQuery({
    queryKey: ['quotes', 'whatsapp-status'],
    queryFn: () => quotesApi.whatsappStatus(),
    enabled: open,
    staleTime: 5 * 60 * 1000,
  });

  const { data: teamUsers = [] } = useQuery({
    queryKey: ['users', 'share-team'],
    queryFn: () => usersApi.search('', 100),
    enabled: open && team,
    staleTime: 5 * 60 * 1000,
  });

  const waText = useMemo(() => {
    if (!q) return '';
    let t = team ? buildTeamWhatsAppText(q) : buildWhatsAppText(q, wa);
    if (wa.attachPdf) t += '\n\n📄 A detailed PDF itinerary is attached for your reference.';
    return t;
  }, [q, wa, team]);

  const emailHtml = useMemo(() => {
    if (!q) return '';
    let h = team ? buildTeamEmailHtml(q) : buildEmailHtml(q, em);
    if (em.attachPdf) h += '<p style="color:#6b7280;font-size:11px;margin-top:8px">📎 A detailed PDF itinerary is attached for your reference.</p>';
    return h;
  }, [q, em, team]);

  if (!open) return null;

  const guest = q?.query?.guest || {};
  const phone = guest.phones?.[0];
  const guestNum = phone ? `${phone.countryCode || '91'}${phone.number || ''}`.replace(/\D/g, '') : '';
  // The sales-team copy goes only to the team member chosen here, never to the guest.
  const teamDigits = teamPhone.replace(/\D/g, '');
  const teamNum = teamDigits.length === 10 ? `91${teamDigits}` : teamDigits;
  const waNum = team ? teamNum : guestNum;
  const pickTeamMember = (id) => {
    const u = teamUsers.find((x) => x._id === id);
    if (!u) return;
    setTeamPhone(u.phone || '');
    setTeamEmail(u.email || '');
  };
  const num = q?.quoteNumber || q?.query?.queryNumber || '';
  // Files are named after the trip's reference ID: GA002-Quotation.pdf
  const ref = tripRef(q?.query) || `Quote-${num}`;

  // Can this actually be delivered from here, or does it have to go through the agent's own
  // WhatsApp app? Both facts matter: a linked gateway is no use without a number to send to.
  const canSendDirect = !!waStatus?.enabled && !!waNum;

  // wa.me hands the text to WhatsApp and stops — the agent still has to press send, and a
  // file cannot ride along at all. So the PDF line is dropped here rather than promising an
  // attachment that this route can never carry.
  const openInWhatsApp = () => {
    const base = waNum ? `https://wa.me/${waNum}` : 'https://wa.me/';
    const text = wa.attachPdf
      ? waText.replace(/\n*📄 A detailed PDF itinerary is attached for your reference\.$/, '')
      : waText;
    window.open(`${base}?text=${encodeURIComponent(text)}`, '_blank');
    if (wa.attachPdf) toast('Opened WhatsApp. The PDF cannot be attached this way — use Send to deliver it.', { icon: '📄' });
  };

  const sendWhatsAppApi = async () => {
    if (!waNum) return toast.error(team ? 'Choose a team member or enter their WhatsApp number' : 'No guest phone on file');
    try {
      setWaApiBusy(true);
      const r = await quotesApi.shareWhatsApp(quoteId, {
        phone: waNum,
        text: waText,
        internal: team,
        // Without this the server sends text only, and the message's own "PDF is attached"
        // line is a lie to the guest.
        attachPdf: wa.attachPdf,
      });
      toast.success(r?.pdf ? `Quotation PDF sent to +${waNum}` : `Sent to +${waNum}`);
    } catch (e) {
      toast.error(e.message || 'Could not send via WhatsApp');
    } finally {
      setWaApiBusy(false);
    }
  };

  // One button, the obvious thing: deliver it. Only when there is no gateway or no number
  // does it fall back to handing the message to the agent's own WhatsApp.
  const sendWhatsApp = () => (canSendDirect ? sendWhatsAppApi() : openInWhatsApp());

  const downloadPdf = async () => {
    try {
      setPdfBusy(true);
      const blob = await quotesApi.pdf(quoteId);
      downloadBlob(blob, `${ref}-Quotation.pdf`);
    } catch (e) {
      toast.error(e.message || 'Could not generate PDF');
    } finally {
      setPdfBusy(false);
    }
  };

  const sendEmail = async () => {
    const to = (team ? teamEmail : (toEmail || guest.email || '')).trim();
    if (!to) return toast.error(team ? 'Choose a team member or enter their email' : 'Enter a recipient email address');
    try {
      setEmailBusy(true);
      await quotesApi.shareEmail(quoteId, { email: to, html: emailHtml, attachPdf: em.attachPdf, internal: team });
      toast.success(`Email sent to ${to}`);
    } catch (e) {
      toast.error(e.message || 'Could not send the email');
    } finally {
      setEmailBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4 pt-12" onClick={onClose}>
      <div className="card card-flush w-full max-w-2xl animate-scale-in overflow-hidden bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          <h3 className="font-semibold text-slate-900">Share Package</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-700">✕</button>
        </div>

        {/* Who it is for */}
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-slate-50 px-5 py-2.5">
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {[
              { k: 'customer', label: 'For customer', icon: User },
              { k: 'team', label: 'For sales team', icon: Lock },
            ].map((a) => (
              <button
                key={a.k}
                type="button"
                onClick={() => setAudience(a.k)}
                className={cn('inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[12.5px] font-semibold transition',
                  audience === a.k ? (a.k === 'team' ? 'bg-amber-500 text-white' : 'bg-brand-600 text-white') : 'text-slate-600 hover:bg-slate-50')}
              >
                <a.icon size={13} /> {a.label}
              </button>
            ))}
          </div>
          <span className="text-[12px] text-slate-500">
            {team
              ? 'Internal brief: costing, profit and day-wise destination plan. Sent only to the team member you choose.'
              : 'Trip details for the guest, without amounts.'}
          </span>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-slate-200 px-5">
          {[{ k: 'whatsapp', label: 'WhatsApp', icon: MessageCircle }, { k: 'email', label: 'Email', icon: Mail }].map((t) => (
            <button
              key={t.k}
              onClick={() => setTab(t.k)}
              className={cn('flex items-center gap-1.5 border-b-2 px-3 py-2.5 text-sm font-medium -mb-px',
                tab === t.k ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700')}
            >
              <t.icon size={15} /> {t.label}
            </button>
          ))}
        </div>

        {isLoading || !q ? (
          <div className="flex items-center justify-center gap-2 py-20 text-slate-400"><Loader2 size={18} className="animate-spin" /> Loading package…</div>
        ) : tab === 'whatsapp' ? (
          <div>
            {/* Toggle bar */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
              {team ? (
                <TeamRecipient users={teamUsers} onPick={pickTeamMember} value={teamPhone} onChange={setTeamPhone} placeholder="Team member's WhatsApp number" type="tel" />
              ) : (
                <>
                  <span className="text-xs text-slate-400">Use toggles to customise the content according to your needs.</span>
                  <Toggle checked={!wa.hideTotalPrice} onChange={(v) => setWa((s) => ({ ...s, hideTotalPrice: !v }))} label="Show Price" />
                  <Toggle checked={wa.includeItinerary} onChange={(v) => setWa((s) => ({ ...s, includeItinerary: v }))} label="Itinerary" />
                </>
              )}
              <Toggle checked={wa.attachPdf} onChange={(v) => setWa((s) => ({ ...s, attachPdf: v }))} label="PDF" />
              <button onClick={downloadPdf} disabled={pdfBusy} className="btn-secondary ml-auto text-xs">
                {pdfBusy ? <Loader2 size={13} className="animate-spin" /> : <FileText size={13} />} Download PDF
              </button>
            </div>
            {/* Preview */}
            <div className="max-h-[55vh] overflow-y-auto bg-slate-100 p-4">
              <div
                className="rounded-lg bg-[#dcf8c6] p-4 text-[13px] leading-relaxed text-slate-800 shadow-sm"
                dangerouslySetInnerHTML={{ __html: whatsappToHtml(waText) }}
              />
            </div>
            {/* Footer */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-5 py-3">
              <button
                onClick={sendWhatsApp}
                disabled={waApiBusy}
                title={canSendDirect
                  ? `Send to +${waNum}${wa.attachPdf ? ' with the quotation PDF' : ''}`
                  : 'Opens WhatsApp with the message ready — you still press send'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-600 disabled:opacity-60"
              >
                {waApiBusy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />}
                {canSendDirect ? `Send to +${waNum}` : 'Open in WhatsApp'}
              </button>
              {canSendDirect && (
                <button
                  onClick={openInWhatsApp}
                  title="Open WhatsApp with the message ready instead of sending it from here"
                  className="btn-secondary text-sm"
                >
                  <MessageCircle size={14} /> Open in WhatsApp
                </button>
              )}
              <button onClick={() => navigator.clipboard.writeText(waText).then(() => toast.success('Copied'), () => toast.error('Copy failed'))} className="btn-secondary text-sm">
                <Copy size={14} /> Copy
              </button>
              {!waNum && (
                <span className="text-xs text-amber-600">
                  {team ? 'Choose a team member above to send the internal brief.' : 'No guest phone on file — opens WhatsApp without a recipient.'}
                </span>
              )}
            </div>
          </div>
        ) : (
          <div>
            {/* Toggle bar */}
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-slate-100 bg-slate-50 px-5 py-2.5">
              {!team && (
                <>
                  <Toggle checked={!em.hidePrices} onChange={(v) => setEm((s) => ({ ...s, hidePrices: !v }))} label="Show Price" />
                  <Toggle checked={em.removeItinerary} onChange={(v) => setEm((s) => ({ ...s, removeItinerary: v }))} label="Remove Itinerary" />
                  <Toggle checked={em.removeTerms} onChange={(v) => setEm((s) => ({ ...s, removeTerms: v }))} label="Remove Terms" />
                  <Toggle checked={em.removeTransports} onChange={(v) => setEm((s) => ({ ...s, removeTransports: v }))} label="Remove Transports & Activities" />
                </>
              )}
              <Toggle checked={em.attachPdf} onChange={(v) => setEm((s) => ({ ...s, attachPdf: v }))} label="PDF" />
              <div className="ml-auto flex gap-2">
                <button onClick={() => copyRichHtml(emailHtml)} className="btn-secondary text-xs"><Copy size={13} /> Copy</button>
                <button onClick={() => downloadBlob(new Blob([emailHtmlToWordDoc(emailHtml)], { type: 'application/msword' }), team ? `${ref}-Sales-Brief.doc` : `${ref}-Quotation.doc`)} className="btn-secondary text-xs">
                  <Download size={13} /> Word
                </button>
              </div>
            </div>
            {/* Preview */}
            <div className="max-h-[55vh] overflow-y-auto bg-white p-5">
              <div dangerouslySetInnerHTML={{ __html: emailHtml }} />
            </div>
            {/* Footer: send */}
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-200 px-5 py-3">
              {team ? (
                <TeamRecipient users={teamUsers} onPick={pickTeamMember} value={teamEmail} onChange={setTeamEmail} placeholder="Team member's email" type="email" grow />
              ) : (
                <input
                  type="email"
                  className="input min-w-[220px] flex-1 py-2 text-sm"
                  placeholder={guest.email || 'guest@email.com'}
                  value={toEmail}
                  onChange={(e) => setToEmail(e.target.value)}
                />
              )}
              <button
                onClick={sendEmail}
                disabled={emailBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-brand-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60"
              >
                {emailBusy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send Email
              </button>
              {!team && !guest.email && !toEmail && (
                <span className="w-full text-xs text-amber-600">No guest email on file — enter the recipient above.</span>
              )}
            </div>
          </div>
        )}

        <div className="border-t border-slate-100 px-5 py-2 text-center text-[11px] text-slate-400">
          ProTip: Install WhatsApp (mobile or desktop) for easy messaging.
        </div>
      </div>
    </div>
  );
}
