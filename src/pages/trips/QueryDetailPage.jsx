import { ClientPaged } from '../../components/ui/Pagination.jsx';
import { openDocument, saveDocument, tripRef } from '../../lib/pdfFallback.js';
import LeadQualityToggle from '../../components/leads/LeadQualityToggle.jsx';
import { usePaymentAmountGuard } from '../../components/form/usePaymentAmountGuard.jsx';
import { useState, useRef, useEffect } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format, formatDistanceToNow, addDays } from 'date-fns';
import toast from 'react-hot-toast';
import {
  ArrowLeft, MessagesSquare, MapPin, Calendar, Users, Phone, Mail, Tag as TagIcon, MessageSquare,
  User as UserIcon, MoreVertical, Pencil, Ban, Plus, FileText, CheckCircle2, Clock, Circle, Trash2, ListChecks, Share2,
  Bed, Bus, CreditCard, History, ChevronRight, ChevronDown, Sparkles, CalendarDays, ScrollText,
} from 'lucide-react';
import { queriesApi } from '../../api/queries.js';
import { bookingsApi } from '../../api/bookings.js';
import { quotesApi } from '../../api/quotes.js';
import { commentsApi } from '../../api/comments.js';
import { installmentsApi } from '../../api/installments.js';
import { activityLogApi } from '../../api/activities.js';
import { useAuth } from '../../store/AuthContext.jsx';
import { usersApi, inclusionExclusionApi } from '../../api/masterData.js';
import { cn } from '../../lib/cn.js';
import { groupHotelOptions, hotelsBilledTotal } from '../../lib/pricing.js';
import { tripNo, localInputToIso } from '../../lib/format.js';
import { company } from '../../config/company.js';
import Modal from '../../components/ui/Modal.jsx';
import AsyncSelect from '../../components/form/AsyncSelect.jsx';
import SharePackageModal from '../../components/quotes/SharePackageModal.jsx';
import ServiceBookingsTab from '../../components/trips/ServiceBookingsTab.jsx';
import { ProformaSection, ProfitSection, GstInvoiceModal } from '../../components/trips/AccountingSections.jsx';
import DocsVouchers from '../../components/trips/DocsVouchers.jsx';
import SendWhatsAppModal from '../../components/trips/SendWhatsAppModal.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import NextFollowUpModal, { FollowUpField, followUpIso } from '../../components/trips/NextFollowUpModal.jsx';

const TERMINAL_LABEL = { canceled: 'Canceled', dropped: 'Dropped', dead: 'Dead Lead' };
const DEAD_REASONS = [
  { value: 'not_answered', label: 'Not Answered' },
  { value: 'not_interested', label: 'Not Interested' },
];
// Drop is allowed before conversion; Cancel only after.
const BEFORE_CONVERT = ['new_query', 'in_progress', 'in_conversation'];
const AFTER_CONVERT = ['converted', 'on_trip'];

function Field({ icon: Icon, label, children }) {
  return (
    <div className="flex items-start gap-3">
      <Icon size={16} className="mt-0.5 text-gray-400" />
      <div><p className="text-xs uppercase tracking-wide text-gray-400">{label}</p><p className="text-sm font-medium text-gray-900">{children || '—'}</p></div>
    </div>
  );
}

function KebabMenu({ status, onEdit, onDrop, onCancel }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const canDrop = BEFORE_CONVERT.includes(status);
  const canCancel = AFTER_CONVERT.includes(status);
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="btn-secondary px-2"><MoreVertical size={16} /></button>
      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 w-44 overflow-hidden rounded-lg border border-gray-200 bg-white py-1 shadow-xl">
          <button onClick={() => { setOpen(false); onEdit(); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"><Pencil size={14} /> Edit Details</button>
          {canDrop && <button onClick={() => { setOpen(false); onDrop(); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"><Ban size={14} /> Drop Query</button>}
          {canCancel && <button onClick={() => { setOpen(false); onCancel(); }} className="flex w-full items-center gap-2 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"><Ban size={14} /> Cancel Trip</button>}
        </div>
      )}
    </div>
  );
}

// 3-dot menu on a quote panel: Download PDF / open quotation / edit itinerary.
function QuoteMenu({ quote }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const downloadPdf = async () => {
    setBusy(true);
    try {
      const blob = await quotesApi.pdf(quote._id);
      saveDocument(blob, `${tripRef(quote.query) || `Quote-${quote.quoteNumber}`}-Quotation.pdf`);
      setOpen(false);
    } catch { toast.error('Could not generate the PDF'); }
    finally { setBusy(false); }
  };

  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="btn-secondary px-2 text-sm" title="More options"><MoreVertical size={16} /></button>
      {open && (
        <div className="absolute right-0 top-full z-30 mt-1 w-52 overflow-hidden rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
          <button onClick={downloadPdf} disabled={busy} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-left text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-60">
            <FileText size={15} className="text-slate-400" /> {busy ? 'Generating PDF…' : 'Download PDF'}
          </button>
          <Link to={`/quotes/${quote._id}/quotation`} onClick={() => setOpen(false)} className="flex w-full items-center gap-2.5 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50">
            <ScrollText size={15} className="text-slate-400" /> View Quotation
          </Link>
        </div>
      )}
    </div>
  );
}

// Shared modal for the two "lost" outcomes: drop (before convert) / cancel (after convert).
function LostModal({ mode, onClose, onConfirm, pending }) {
  const [reason, setReason] = useState('');
  const [reminderOn, setReminderOn] = useState('');
  const [comments, setComments] = useState('');
  const isCancel = mode === 'canceled';
  const noun = isCancel ? 'Cancellation' : 'Drop';
  return (
    <Modal open={!!mode} onClose={onClose} title={isCancel ? 'Cancel Trip' : 'Drop Query'} width="max-w-xl">
      <div className="space-y-3 rounded-lg bg-amber-50 p-4">
        <p className="text-sm text-amber-700">
          {isCancel
            ? 'Cancel a converted trip when the booking can no longer proceed (e.g. client backed out after confirming).'
            : 'Drop a lead before conversion for reasons like client not interested or plan changed.'}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Reason for {noun}</label><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={isCancel ? 'e.g. Booking cancelled' : 'e.g. Plan dropped'} /></div>
          <div><label className="label">Contact Reminder On (optional)</label><input type="date" className="input" value={reminderOn} onChange={(e) => setReminderOn(e.target.value)} /></div>
        </div>
        <div><label className="label">Comment <span className="text-red-500">*</span></label><textarea rows={2} className="input" value={comments} onChange={(e) => setComments(e.target.value)} placeholder={`What happened — saved in the lead’s notes (${noun.toLowerCase()})`} /></div>
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="btn-secondary">Back</button>
          <button onClick={() => (comments.trim().length < 3 ? toast.error('A comment is required') : onConfirm({ reason, reminderOn, comments }))} disabled={pending} className="rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 disabled:opacity-50">
            {pending ? 'Saving…' : isCancel ? 'Mark as Canceled' : 'Mark as Dropped'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// Move a lead into Dead Leads (guest not answering / not interested) or bring it back.
// The comment is required both ways, so the notes later show why and who.
function DeadLeadModal({ mode, onClose, onConfirm, pending }) {
  const [reason, setReason] = useState('');
  const [comment, setComment] = useState('');
  const [backTo, setBackTo] = useState('new_query');
  const [when, setWhen] = useState('');
  const toDead = mode === 'to_dead';
  useEffect(() => { setReason(''); setComment(''); setBackTo('new_query'); setWhen(''); }, [mode]);
  const submit = () => {
    if (toDead && !reason) return toast.error('Choose a reason: Not Answered or Not Interested');
    if (comment.trim().length < 3) return toast.error('A comment is required');
    if (toDead) return onConfirm({ status: 'dead', deadReason: reason, comment: comment.trim() });
    const followUpAt = followUpIso(when);
    if (followUpAt) onConfirm({ status: backTo, comment: comment.trim(), followUpAt });
  };
  return (
    <Modal open={!!mode} onClose={onClose} title={toDead ? 'Move to Dead Leads' : 'Move back from Dead Leads'} width="max-w-lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {toDead
            ? 'The lead leaves New Query and goes to the Dead Leads tab. Your comment is saved in the lead’s notes.'
            : 'The lead goes back to the working list. Your comment is saved in the lead’s notes.'}
        </p>
        {toDead ? (
          <div>
            <label className="label">Reason <span className="text-red-500">*</span></label>
            <div className="grid grid-cols-2 gap-2">
              {DEAD_REASONS.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setReason(r.value)}
                  className={cn(
                    'rounded-lg border px-3 py-2.5 text-sm font-medium transition',
                    reason === r.value ? 'border-brand-500 bg-brand-50 text-brand-700' : 'border-slate-200 text-slate-700 hover:bg-slate-50'
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <label className="label">Move to</label>
            <select className="input" value={backTo} onChange={(e) => setBackTo(e.target.value)}>
              <option value="new_query">New Query</option>
              <option value="in_progress">In Progress</option>
            </select>
          </div>
        )}
        {!toDead && <FollowUpField value={when} onChange={setWhen} />}
        <div>
          <label className="label">Comment <span className="text-red-500">*</span></label>
          <textarea
            rows={3}
            className="input"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={toDead ? 'e.g. Called 3 times on 15 Dec, phone switched off' : 'e.g. Guest called back, wants a quote for March'}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary">Back</button>
          <button onClick={submit} disabled={pending} className="btn-primary">
            {pending ? 'Saving…' : toDead ? 'Move to Dead Leads' : 'Move back'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// Move a lead into In Conversation (talked to, now not replying; the team keeps trying before
// calling it a Dead Lead) or back to the working list. A comment is required both ways.
function ConversationModal({ mode, onClose, onConfirm, pending }) {
  const [comment, setComment] = useState('');
  const [backTo, setBackTo] = useState('in_progress');
  const [when, setWhen] = useState('');
  const toConv = mode === 'to_conv';
  useEffect(() => { setComment(''); setBackTo('in_progress'); setWhen(''); }, [mode]);
  const submit = () => {
    if (comment.trim().length < 3) return toast.error('A comment is required');
    const followUpAt = followUpIso(when);
    if (followUpAt) onConfirm({ status: toConv ? 'in_conversation' : backTo, comment: comment.trim(), followUpAt });
  };
  return (
    <Modal open={!!mode} onClose={onClose} title={toConv ? 'Move to In Conversation' : 'Move back from In Conversation'} width="max-w-lg">
      <div className="space-y-4">
        <p className="text-sm text-slate-600">
          {toConv
            ? 'Use this when you talked to the guest but they stopped replying. The lead goes to the In Conversation tab so the team keeps following up before marking it a Dead Lead. Your comment is saved in the lead’s notes.'
            : 'The guest is replying again. The lead goes back to the working list. Your comment is saved in the lead’s notes.'}
        </p>
        {!toConv && (
          <div>
            <label className="label">Move to</label>
            <select className="input" value={backTo} onChange={(e) => setBackTo(e.target.value)}>
              <option value="in_progress">In Progress</option>
              <option value="new_query">New Query</option>
            </select>
          </div>
        )}
        <FollowUpField value={when} onChange={setWhen} />
        <div>
          <label className="label">Comment <span className="text-red-500">*</span></label>
          <textarea
            rows={3}
            className="input"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder={toConv ? 'e.g. Sent the quote on 20 Dec, no reply to 2 calls and WhatsApp' : 'e.g. Guest replied, wants changes to the hotel'}
          />
        </div>
        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="btn-secondary">Back</button>
          <button onClick={submit} disabled={pending} className="btn-primary">
            {pending ? 'Saving…' : toConv ? 'Move to In Conversation' : 'Move back'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function AddCommentModal({ open, onClose, onSave, pending }) {
  const [body, setBody] = useState('');
  const [actionable, setActionable] = useState(true);
  const [dueDate, setDueDate] = useState('');
  const [assignee, setAssignee] = useState(null);
  const submit = () => {
    if (!body.trim()) return toast.error('Enter a comment');
    if (actionable && !dueDate) return toast.error('Set the due date for this follow-up');
    onSave({ body, isActionable: actionable, dueDate: localInputToIso(dueDate), assignedTo: assignee?._id });
    setBody(''); setDueDate(''); setAssignee(null); setActionable(true);
  };
  return (
    <Modal open={open} onClose={onClose} title="Add Task / Comment" width="max-w-2xl">
      <div className="space-y-3">
        <div><label className="label">Comment</label><textarea rows={3} className="input" value={body} onChange={(e) => setBody(e.target.value)} placeholder="Body of the comment here…" /></div>
        <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-gray-200 p-3">
          <input type="checkbox" checked={actionable} onChange={(e) => setActionable(e.target.checked)} className="mt-0.5" />
          <span><span className="text-sm font-medium text-gray-800">Mark it as actionable comment</span><br /><span className="text-xs text-gray-400">This will make it show up in the demanding comments section</span></span>
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <div><label className="label">Due Date {actionable ? <span className="text-red-500">*</span> : '(optional)'}</label><input type="datetime-local" className="input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} /></div>
          <div><label className="label">Assign To (optional)</label><AsyncSelect loadOptions={usersApi.search} value={assignee} onChange={setAssignee} placeholder="Leave empty for yourself" /></div>
        </div>
        <div className="flex justify-end gap-2 pt-1"><button onClick={onClose} className="btn-secondary">Cancel</button><button onClick={submit} disabled={pending} className="btn-primary">{pending ? 'Saving…' : 'Save'}</button></div>
      </div>
    </Modal>
  );
}

const TABS = [
  { key: 'basic', label: 'Basic Details' },
  { key: 'quotes', label: 'All Quotes' },
  { key: 'new_quote', label: 'New Quote' },
  { key: 'services', label: 'Services Bookings' },
  { key: 'accounting', label: 'Accounting' },
  { key: 'docs', label: 'Docs' },
  { key: 'activities', label: 'Activities' },
];
// Tabs that only make sense once the trip is booked (hidden for enquiry-stage trips).
const BOOKING_TABS = ['services', 'accounting', 'docs'];

const STATUS_BADGE = {
  new_query: 'bg-blue-50 text-blue-700', in_progress: 'bg-amber-50 text-amber-700',
  converted: 'bg-green-50 text-green-700', on_trip: 'bg-purple-50 text-purple-700',
  past: 'bg-gray-100 text-gray-600', canceled: 'bg-red-50 text-red-700', dropped: 'bg-red-50 text-red-700',
  in_conversation: 'bg-cyan-50 text-cyan-700',
  dead: 'bg-zinc-100 text-zinc-600',
};
const ALL_LABEL = {
  new_query: 'New Query', in_progress: 'In Progress', converted: 'Converted', in_conversation: 'In Conversation',
  on_trip: 'On Trip', past: 'Past Trips', ...TERMINAL_LABEL,
};

const pkgOf = (quote) => quote?.packages?.[quote.selectedPackageIndex || 0] || quote?.packages?.[0] || null;
const paxLabel = (pax) => pax ? `${pax.adults || 0}A${pax.children?.length ? `, ${pax.children.length}C` : ''}` : '';

export default function QueryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const [tab, setTab] = useState('basic');
  const [lostMode, setLostMode] = useState(null);
  const [deadMode, setDeadMode] = useState(null); // 'to_dead' | 'from_dead' | null
  const [convMode, setConvMode] = useState(null); // 'to_conv' | 'from_conv' | null
  const [commentOpen, setCommentOpen] = useState(false);
  const [waOpen, setWaOpen] = useState(false);
  const [shareQuoteId, setShareQuoteId] = useState(null);

  const { data: q, isLoading } = useQuery({ queryKey: ['query', id], queryFn: () => queriesApi.get(id) });
  const { data: quotes = [] } = useQuery({ queryKey: ['quotes', id], queryFn: () => quotesApi.listForQuery(id), enabled: !!id });
  const { data: comments = [] } = useQuery({ queryKey: ['comments', id], queryFn: () => commentsApi.listForQuery(id), enabled: !!id });

  const selQuoteId = (quotes.find((x) => x.status === 'accepted') || quotes[0])?._id;
  const { data: fullQuote } = useQuery({ queryKey: ['quote-full', selQuoteId], queryFn: () => quotesApi.get(selQuoteId), enabled: !!selQuoteId });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['query', id] });
    qc.invalidateQueries({ queryKey: ['queries'] });
    qc.invalidateQueries({ queryKey: ['query-stats'] });
  };
  const refreshComments = () => qc.invalidateQueries({ queryKey: ['comments', id] });

const lostMut = useMutation({
    mutationFn: async ({ reason, reminderOn, comments: c }) => {
      // The server saves the comment in the lead's notes with the move.
      await queriesApi.setStatus(id, lostMode, reason, reminderOn || undefined, c.trim());
    },
    onSuccess: () => { toast.success(lostMode === 'canceled' ? 'Trip cancelled' : 'Query dropped'); setLostMode(null); refresh(); refreshComments(); },
    onError: (e) => toast.error(e.message),
  });
  const deadMut = useMutation({
    mutationFn: (payload) => queriesApi.moveDead(id, payload),
    onSuccess: (_, payload) => {
      toast.success(payload.status === 'dead' ? 'Moved to Dead Leads' : 'Lead moved back');
      setDeadMode(null); refresh(); refreshComments();
    },
    onError: (e) => toast.error(e.message),
  });
  const convMut = useMutation({
    mutationFn: (payload) => queriesApi.moveDead(id, payload),
    onSuccess: (_, payload) => {
      toast.success(payload.status === 'in_conversation' ? 'Moved to In Conversation' : 'Lead moved back');
      setConvMode(null); refresh(); refreshComments();
    },
    onError: (e) => toast.error(e.message),
  });
  const addCommentMut = useMutation({
    mutationFn: (payload) => commentsApi.create({ query: id, ...payload }),
    onSuccess: (saved) => {
      // Newest first, like the list: the new task shows at once instead of "none" until refetch.
      if (saved?._id) qc.setQueryData(['comments', id], (old = []) => [saved, ...old.filter((c) => c._id !== saved._id)]);
      toast.success('Saved'); setCommentOpen(false); refreshComments();
      qc.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (e) => toast.error(e.message),
  });
  const [nextFor, setNextFor] = useState(null); // task id waiting for its next follow-up
  const toggleResolve = useMutation({
    mutationFn: ({ cid, isResolved, next }) => commentsApi.update(cid, { isResolved, nextFollowUp: next }),
    onSuccess: () => { setNextFor(null); refreshComments(); qc.invalidateQueries({ queryKey: ['tasks'] }); },
    onError: (e, vars) => {
      if (/next follow-up/i.test(e.message || '') && !vars.next) return setNextFor(vars.cid);
      toast.error(e.message);
    },
  });

  if (isLoading) return <div className="py-20 text-center text-gray-400">Loading…</div>;
  if (!q) return <div className="py-20 text-center text-gray-500">Query not found.</div>;

  // An open lead moves to another stage only after its lead quality is marked.
  const needsQuality = ['new_query', 'in_progress', 'in_conversation'].includes(q.status) && !q.leadQuality?.status;
  // Follow-ups are mandatory until the lead is closed.
  const isOpenLead = ['new_query', 'in_progress', 'in_conversation'].includes(q.status);
  const pendingFollowUps = comments.filter((c) => c.isActionable && !c.isResolved && c.dueDate);
  const nextFollowUp = pendingFollowUps.map((c) => new Date(c.dueDate)).sort((a, b) => a - b)[0];
  const resolveTask = (cid, isResolved) => {
    const c = comments.find((x) => x._id === cid);
    const last = isResolved && isOpenLead && c?.isActionable && !pendingFollowUps.some((x) => x._id !== cid);
    if (last) return setNextFor(cid);
    toggleResolve.mutate({ cid, isResolved });
  };
  const gate = (fn) => () => {
    if (needsQuality) return toast.error('Mark the lead quality first: Qualified, Not Qualified or Not Answered');
    fn();
  };

  const guestName = [q.guest?.salutation, q.guest?.name].filter(Boolean).join(' ') || 'Unnamed guest';
  const dests = (q.destinations || []).map((d) => d.name).join(', ');
  const pkgTotal = quotes.find((x) => x.status === 'accepted')?.pricing?.total ?? quotes[0]?.pricing?.total ?? 0;

  // Booking-only tabs are hidden while the trip is still an enquiry (new query / in progress);
  // they appear once it's converted/booked.
  const isBooked = ['converted', 'on_trip', 'past'].includes(q.status);
  const visibleTabs = TABS.filter((t) => isBooked || !BOOKING_TABS.includes(t.key));
  const activeTab = visibleTabs.some((t) => t.key === tab) ? tab : 'basic';

  return (
    <div>
      {/* Breadcrumb */}
      <div className="flex items-center gap-3 border-b border-gray-200 bg-gray-50 px-6 py-2.5 text-sm">
        <button onClick={() => navigate(-1)} className="text-gray-600 hover:text-gray-900"><ArrowLeft size={18} /></button>
        <span className="font-semibold text-gray-900">Trip Details</span>
        <span className="text-gray-400">/</span>
        <Link to="/trips" className="text-gray-500 hover:text-gray-800">Trips</Link>
      </div>

      {/* Header meta */}
      <div className="border-b border-gray-200 bg-white px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="flex flex-wrap items-center gap-2 text-lg font-bold text-gray-900">
              # {tripNo(q.queryNumber)} <span className="text-gray-300">•</span> {guestName} <span className="text-gray-300">•</span> <span className="font-semibold">{dests || '—'}</span>
              <span className={cn('rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ring-black/5', STATUS_BADGE[q.status])}>{ALL_LABEL[q.status] || q.status}</span>
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-500">
              {/* The agency's own reference — what an agent reads out when the guest calls. */}
              {q.referenceId && (
                <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-600">{q.referenceId}</span>
              )}
              <span className="flex items-center gap-1"><Calendar size={12} /> {q.startDate ? format(new Date(q.startDate), 'd MMM, yyyy') : 'Flexible'} · {q.nights}N, {q.days}D</span>
              <span className="flex items-center gap-1"><Users size={12} /> {paxLabel(q.pax)}</span>
              <span className="flex items-center gap-1"><Phone size={12} /> {q.guest?.phones?.[0] ? `+${q.guest.phones[0].countryCode} ${q.guest.phones[0].number}` : '—'}</span>
            </div>
            {/* Lead quality, marked after the first call. Only on open enquiries. */}
            {['new_query', 'in_progress', 'in_conversation'].includes(q.status) && (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-gray-500">
                <span>Lead quality{needsQuality && <span className="text-red-500"> *</span>}:</span>
                <LeadQualityToggle queryId={id} value={q.leadQuality} invalidate={[['query', id]]} />
                {needsQuality && <span className="font-medium text-red-600">Required before moving this lead</span>}
              </div>
            )}
            {isOpenLead && (
              <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs">
                {nextFollowUp ? (
                  <span className={cn('font-medium', nextFollowUp < new Date() ? 'text-red-600' : 'text-gray-600')}>
                    Next follow-up: {format(nextFollowUp, 'd MMM, h:mm a')}{nextFollowUp < new Date() ? ' (overdue)' : ''}
                  </span>
                ) : (
                  <>
                    <span className="font-semibold text-red-600">No follow-up set: every open lead needs one</span>
                    <button onClick={() => setCommentOpen(true)} className="rounded-md border border-red-200 bg-red-50 px-2 py-0.5 font-medium text-red-700 hover:bg-red-100">Add follow-up</button>
                  </>
                )}
              </div>
            )}
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">Package (INR)</p>
              <p className="text-lg font-bold text-gray-900">{(pkgTotal || 0).toLocaleString('en-IN')}</p>
            </div>
            <div className="text-right">
              <p className="text-[11px] uppercase tracking-wide text-gray-400">Sales / Ops</p>
              <p className="text-sm font-medium text-gray-700">{q.owner?.name || 'Not set'}</p>
            </div>
            <div className="flex items-center gap-2">
              {['new_query', 'in_progress'].includes(q.status) && (
                <button
                  onClick={gate(() => setConvMode('to_conv'))}
                  title="Talked to the guest but they are not replying now"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-200 bg-cyan-50 px-3 py-1.5 text-sm font-medium text-cyan-700 hover:bg-cyan-100"
                >
                  <MessagesSquare size={14} /> In Conversation
                </button>
              )}
              {q.status === 'in_conversation' && (
                <button
                  onClick={gate(() => setConvMode('from_conv'))}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-100"
                >
                  <ArrowLeft size={14} /> Move back
                </button>
              )}
              {BEFORE_CONVERT.includes(q.status) && (
                <button
                  onClick={gate(() => setDeadMode('to_dead'))}
                  title="Guest not answering or not interested"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
                >
                  <Ban size={14} /> Dead Lead
                </button>
              )}
              {q.status === 'dead' && (
                <button
                  onClick={() => setDeadMode('from_dead')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-brand-50 px-3 py-1.5 text-sm font-medium text-brand-700 hover:bg-brand-100"
                >
                  <ArrowLeft size={14} /> Move back
                </button>
              )}
              <button
                onClick={() => setWaOpen(true)}
                title="Send a WhatsApp template message to this guest"
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-100"
              >
                <MessageSquare size={14} /> WhatsApp
              </button>
              <KebabMenu status={q.status} onEdit={() => navigate(`/trips/${id}/edit`)} onDrop={gate(() => setLostMode('dropped'))} onCancel={() => setLostMode('canceled')} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-6 no-scrollbar overflow-x-auto border-b border-gray-200 bg-white px-4 sm:px-6">
        {visibleTabs.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn('flex items-center gap-1.5 whitespace-nowrap border-b-2 py-3 text-sm font-medium', activeTab === t.key ? 'border-brand-600 font-semibold text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-800')}>
            {t.label}{t.key === 'quotes' && quotes.length ? <span className="rounded-full bg-gray-100 px-1.5 text-xs">{quotes.length}</span> : null}
          </button>
        ))}
      </div>

      <div className="px-4 py-4 sm:px-6 sm:py-5">
        {activeTab === 'basic' && (
          <BasicDetailsTab
            q={q} quote={fullQuote} comments={comments}
            canConvert={BEFORE_CONVERT.includes(q.status)}
            onShare={setShareQuoteId}
            onAddComment={() => setCommentOpen(true)}
            onToggleResolve={resolveTask}
            onSaved={refresh}
          />
        )}
        {activeTab === 'quotes' && <QuotesTab id={id} quotes={quotes} onShare={setShareQuoteId} canConvert={BEFORE_CONVERT.includes(q.status)} />}
        {activeTab === 'new_quote' && <NewQuoteTab id={id} nights={q.nights} />}
        {activeTab === 'services' && <ServiceBookingsTab queryId={id} quote={fullQuote} startDate={q.startDate} guest={q.guest} queryNumber={q.queryNumber} pax={q.pax} />}
        {activeTab === 'accounting' && <AccountingTab id={id} query={q} quote={fullQuote} />}
        {activeTab === 'docs' && <DocsTab quotes={quotes} queryId={id} />}
        {activeTab === 'activities' && <ActivitiesTab id={id} />}
      </div>

      <DeadLeadModal mode={deadMode} onClose={() => setDeadMode(null)} onConfirm={(d) => deadMut.mutate(d)} pending={deadMut.isPending} />
      <NextFollowUpModal open={!!nextFor} onClose={() => setNextFor(null)} pending={toggleResolve.isPending} onSave={(next) => toggleResolve.mutate({ cid: nextFor, isResolved: true, next })} />
      <ConversationModal mode={convMode} onClose={() => setConvMode(null)} onConfirm={(d) => convMut.mutate(d)} pending={convMut.isPending} />
      <LostModal mode={lostMode} onClose={() => setLostMode(null)} onConfirm={(d) => lostMut.mutate(d)} pending={lostMut.isPending} />
      <AddCommentModal open={commentOpen} onClose={() => setCommentOpen(false)} onSave={(d) => addCommentMut.mutate(d)} pending={addCommentMut.isPending} />
      <SharePackageModal quoteId={shareQuoteId} open={!!shareQuoteId} onClose={() => setShareQuoteId(null)} />
      {waOpen && (
        <SendWhatsAppModal
          ctx={{
            query: q,
            quote: fullQuote,
            // Document links (quotation / voucher) are minted by the modal as
            // public tokenised URLs; only the payment link is built here.
            links: company.paymentBaseUrl ? { payment: company.paymentBaseUrl } : {},
          }}
          // Preselect the template that matches where the trip is right now.
          defaultKey={isBooked ? 'package_confirmed' : 'quotation_sent'}
          onClose={() => setWaOpen(false)}
        />
      )}
    </div>
  );
}

/* ----------------------------- Basic Details ----------------------------- */
function BasicDetailsTab({ q, quote, comments, canConvert, onShare, onAddComment, onToggleResolve, onSaved }) {
  const pkg = pkgOf(quote);
  const openTasks = comments.filter((c) => c.isActionable && !c.isResolved);
  const options = quote?.packages?.length ? quote.packages : [];
  const multi = options.length > 1;
  const startDate = quote?.startDate ? new Date(quote.startDate) : (q.startDate ? new Date(q.startDate) : null);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-6">
        {!quote ? (
          /* No quote yet — offer Sembark-style suggested quotations to copy from. */
          <NewQuoteTab id={q._id} nights={q.nights} />
        ) : (
          <>
            <div className="card p-5">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-100 pb-3">
                <h3 className="font-semibold text-gray-900">Latest Quote</h3>
                <div className="flex items-center gap-2">
                  <Link to={`/quotes/${quote._id}/edit`} className="btn-primary text-sm"><Pencil size={14} /> Edit Quote</Link>
                  <button onClick={() => onShare(quote._id)} className="btn-secondary text-sm"><Share2 size={14} /> Share</button>
                  <QuoteMenu quote={quote} />
                </div>
              </div>
              <p className="mt-3 text-sm font-semibold text-gray-500">Package Quote Price</p>

              {/* Sembark-style option price blocks */}
              <div className="mt-3 flex flex-wrap gap-x-14 gap-y-4">
                {!options.length ? (
                  <p className="flex items-baseline gap-1.5">
                    <span className="text-[11px] font-bold text-brand-600">INR</span>
                    <span className="text-2xl font-bold leading-none text-brand-700">{(quote.pricing?.total || 0).toLocaleString('en-IN')}</span>
                  </p>
                ) : options.map((p, i) => {
                  const isDefault = i === (quote.selectedPackageIndex || 0);
                  return (
                    <div key={i}>
                      <p className="flex items-center gap-2 text-sm font-bold text-gray-900">
                        <span className="underline decoration-gray-300 underline-offset-4">{multi ? `Option ${i + 1}: ` : ''}{p.name || `Package ${i + 1}`}</span>
                        {isDefault && multi && <span className="rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-semibold text-white">Default</span>}
                      </p>
                      <p className="mt-2 flex flex-wrap items-baseline gap-1.5">
                        <span className="text-[11px] font-bold text-brand-600">INR</span>
                        <span className="text-2xl font-bold leading-none text-brand-700">{(p.sellingPrice || 0).toLocaleString('en-IN')}</span>
                        <span className="text-xs font-bold text-gray-700">({p.taxApplied ? 'inc.' : 'exc.'} GST)</span>
                        <span className="mx-1 text-gray-300">/</span>
                        <span className="text-[10px] font-bold text-gray-400">INR</span>
                        <span className="text-sm font-bold text-gray-700">{(p.costPrice || 0).toLocaleString('en-IN')}</span>
                        <span className="text-xs text-gray-400">(cost price)</span>
                      </p>
                    </div>
                  );
                })}
              </div>

              {quote.createdAt && (
                <p className="mt-3 text-xs text-gray-400">
                  Created {formatDistanceToNow(new Date(quote.createdAt), { addSuffix: true })}{quote.createdBy?.name ? ` by ${quote.createdBy.name}` : ''}
                </p>
              )}
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <span className="inline-block rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-500">Latest Quote</span>
                {canConvert && (
                  <Link to={`/trips/${q._id}/convert/${quote._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50">
                    <CheckCircle2 size={13} /> Convert using Quote
                  </Link>
                )}
              </div>

              {/* Trip summary strip */}
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-700">
                <span className="flex items-center gap-1.5"><Calendar size={14} className="text-gray-400" /> {startDate ? format(startDate, 'd MMM, yyyy') : 'Flexible'} for {(quote.nights || 0) + 1} Days</span>
                <span className="text-gray-300">•</span>
                <span className="flex items-center gap-1.5"><Users size={14} className="text-gray-400" /> {quote.pax?.adults || 0} Adult{(quote.pax?.adults || 0) !== 1 ? 's' : ''}{quote.pax?.children?.length ? `, ${quote.pax.children.length} Child${quote.pax.children.length !== 1 ? 'ren' : ''}` : ''}</span>
              </div>
            </div>

            <h3 className="text-base font-bold text-gray-900">Services</h3>

            {/* Accommodation per option — black option pill above each table */}
            {(options.length ? options : [pkg].filter(Boolean)).map((p, i) => (
              <div key={i}>
                {multi && (
                  <span className="mb-2 inline-block rounded-lg bg-gray-900 px-4 py-2 text-sm font-bold text-white">
                    Option {i + 1}: {p.name || `Package ${i + 1}`}
                  </span>
                )}
                {p?.hotels?.length > 0 ? (
                  <div className="card p-5">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Bed size={16} className="text-brand-500" /> Accommodation</h3>
                      {quote?._id && (
                        <Link to={`/quotes/${quote._id}/edit#hotels`} className="btn-secondary px-3 py-1.5 text-xs" title="Change hotels, rooms or rates">
                          <Pencil size={13} /> Edit
                        </Link>
                      )}
                    </div>
                    <div className="rt-wrap overflow-x-auto">
                      <table className="rt w-full text-sm">
                        <thead className="text-left text-xs text-gray-400"><tr><th className="py-1.5 font-medium">Night</th><th className="font-medium">Hotel</th><th className="font-medium">Meal</th><th className="font-medium">Rooms</th><th className="text-right font-medium">Price</th></tr></thead>
                        <tbody className="divide-y divide-gray-100">
                          {nightlyHotelRows(p.hotels).map(({ night, opts, base, perNight }, j) => {
                            const uniq = (vals) => [...new Set(vals.filter(Boolean))];
                            return (
                              <tr key={j}>
                                <td data-th="Night" className="py-2.5 pr-2 align-top">
                                  <p className="font-medium text-gray-800">{ord(night)}</p>
                                  {startDate ? <p className="text-xs text-gray-400">{format(addDays(startDate, night - 1), 'd MMM')}</p> : null}
                                </td>
                                <td data-card="title" className="py-2.5 pr-2 align-top">
                                  {opts.map((o, k) => (
                                    <p key={k} className="font-medium text-gray-900">
                                      {k > 0 && <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">OR</span>}
                                      {o.hotelName}
                                    </p>
                                  ))}
                                  <p className="text-xs text-gray-400">{uniq(opts.map((o) => o.city)).join(' / ')}{opts[0]?.stars ? `, ${opts[0].stars} Star` : ''}</p>
                                </td>
                                <td data-th="Meal" className="py-2.5 pr-2 align-top text-gray-600">{uniq(opts.map((o) => o.mealPlan)).join(' / ') || '—'}</td>
                                <td data-th="Rooms" className="py-2.5 pr-2 align-top">
                                  <p className="text-gray-800">{uniq(opts.map((o) => `${o.rooms || 1} ${o.roomType || 'Room'}`)).join(' / ')}</p>
                                  <p className="text-xs text-gray-400">{(base.paxPerRoom || 2) * (base.rooms || 1)} Pax{base.aweb ? ` +${base.aweb} AWEB` : ''}{base.cweb ? ` +${base.cweb} CWEB` : ''}{base.cnb ? ` +${base.cnb} CNB` : ''}</p>
                                </td>
                                <td data-th="Price" className="py-2.5 text-right align-top">
                                  <p className="font-semibold text-gray-900">{perNight ? inrAmt(perNight) : '—'}</p>
                                  {/* How the night's price is made up: rooms × room rate, plus extra beds. */}
                                  {roomBreakdown(base).map((line, k) => (
                                    <p key={k} className="whitespace-nowrap text-[11px] text-gray-500">{line}</p>
                                  ))}
                                  {!perNight && <p className="text-[11px] text-amber-600">No rate added</p>}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ) : (
                  <div className="card p-5 text-sm text-gray-400">No hotels in this option.</div>
                )}
              </div>
            ))}

            {/* Transportation & Activities */}
            {pkg?.transports?.length > 0 && (
              <div className="card p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h3 className="flex items-center gap-2 font-semibold text-gray-900"><Bus size={16} className="text-brand-500" /> Transportation &amp; Activities</h3>
                  {quote?._id && (
                    <Link to={`/quotes/${quote._id}/edit#transport`} className="btn-secondary px-3 py-1.5 text-xs" title="Change transfers, vehicles or rates">
                      <Pencil size={13} /> Edit
                    </Link>
                  )}
                </div>
                <div className="space-y-2">
                  {(() => {
                    // Rows sharing the same days + location are one service with
                    // multiple service types — merge them into a single card.
                    const groups = [];
                    const byKey = new Map();
                    pkg.transports.forEach((t, i) => {
                      const dayNos = Array.isArray(t.days) && t.days.length ? t.days : [t.day || i + 1];
                      const key = `${[...dayNos].sort((a, b) => a - b).join(',')}|${t.serviceLocation || `#${i}`}`;
                      if (!byKey.has(key)) {
                        const g = { dayNos, loc: t.serviceLocation, types: [], items: [] };
                        byKey.set(key, g);
                        groups.push(g);
                      }
                      const g = byKey.get(key);
                      if (t.serviceType && !g.types.includes(t.serviceType)) g.types.push(t.serviceType);
                      const daysCount = Math.max(1, dayNos.length);
                      (t.items || []).forEach((it) => {
                        if (!it.type) return;
                        // amount is stored by the quote (qty × rate × days); worked out here for older quotes.
                        const amount = Number(it.amount) || (Number(it.qty) || 0) * (Number(it.rate) || 0) * daysCount;
                        g.items.push({ label: `${it.qty || 1}× ${it.type}`, amount, rate: Number(it.rate) || 0, days: daysCount });
                      });
                    });
                    groups.sort((a, b) => (a.dayNos[0] || 0) - (b.dayNos[0] || 0));
                    return groups.map((g, i) => (
                      <div key={i} className="rounded-lg border border-gray-100 p-3">
                        {/* Long vehicle lists wrap below the day/location on
                            phones instead of squeezing it to a sliver. */}
                        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                          <div className="min-w-0">
                            <span className="text-xs font-semibold text-brand-600">Day {g.dayNos.join(', ')}</span>
                            <p className="font-medium text-gray-900">{g.loc || 'Service'}</p>
                            {g.types.map((ty, k) => (
                              <p key={k} className="text-xs text-gray-500">• {ty}</p>
                            ))}
                          </div>
                          <div className="text-xs text-gray-500 sm:max-w-[50%] sm:shrink-0 sm:text-right">
                            {g.items.map((it, k) => (
                              <p key={k}>
                                {it.label}
                                {it.amount ? (
                                  <span className="ml-1.5 text-gray-400">
                                    {it.rate ? `@ ${inrAmt(it.rate)}${it.days > 1 ? ` × ${it.days} days` : ''} = ` : ''}
                                    <span className="font-semibold text-gray-800">{inrAmt(it.amount)}</span>
                                  </span>
                                ) : <span className="ml-1.5 text-amber-600">no rate</span>}
                              </p>
                            ))}
                            {g.items.length > 1 && g.items.some((it) => it.amount) && (
                              <p className="mt-1 border-t border-gray-100 pt-1 font-semibold text-gray-900">Total {inrAmt(g.items.reduce((a, it) => a + it.amount, 0))}</p>
                            )}
                          </div>
                        </div>
                      </div>
                    ));
                  })()}
                </div>
              </div>
            )}

            {/* Special inclusions in hotels */}
            {pkg?.inclusions?.length > 0 && (
              <div className="card p-5">
                <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><Bed size={16} className="text-brand-500" /> Special Hotel Inclusions</h3>
                <div className="divide-y divide-gray-100">
                  {pkg.inclusions.map((inc, i) => (
                    <div key={i} className="flex items-center justify-between py-2 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{inc.service || 'Service'}</p>
                        <p className="text-xs text-gray-400">{[inc.hotelName, inc.night ? `Night ${inc.night}` : null, inc.comments].filter(Boolean).join(' • ')}</p>
                      </div>
                      <span className="font-semibold text-gray-800">{inc.price ? `₹${Number(inc.price).toLocaleString('en-IN')}` : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Other special services */}
            {pkg?.extras?.length > 0 && (
              <div className="card p-5">
                <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><Sparkles size={16} className="text-brand-500" /> Other Special Services</h3>
                <div className="divide-y divide-gray-100">
                  {pkg.extras.map((e, i) => (
                    <div key={i} className="flex items-center justify-between py-2 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{e.label || 'Service'}</p>
                        <p className="text-xs text-gray-400">{[e.date ? format(new Date(e.date), 'd MMM, yyyy') : null, e.comments].filter(Boolean).join(' • ')}</p>
                      </div>
                      <span className="font-semibold text-gray-800">{e.price ? `₹${Number(e.price).toLocaleString('en-IN')}` : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Inclusions / Exclusions */}
            {(quote.inclusions?.length || quote.exclusions?.length) ? (
              <div className="card grid gap-4 p-5 sm:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-green-700">Inclusions</h4>
                  <ul className="space-y-1 text-sm text-gray-600">{(quote.inclusions || []).map((x, i) => <li key={i}>• {x}</li>)}{!quote.inclusions?.length && <li className="text-gray-300">—</li>}</ul>
                </div>
                <div>
                  <h4 className="mb-2 text-sm font-semibold text-red-700">Exclusions</h4>
                  <ul className="space-y-1 text-sm text-gray-600">{(quote.exclusions || []).map((x, i) => <li key={i}>• {x}</li>)}{!quote.exclusions?.length && <li className="text-gray-300">—</li>}</ul>
                </div>
              </div>
            ) : null}

            {quote.terms && (
              <div className="card p-5">
                <h3 className="mb-2 font-semibold text-gray-900">Terms &amp; Conditions</h3>
                <p className="whitespace-pre-wrap text-sm text-gray-600">{quote.terms}</p>
              </div>
            )}
          </>
        )}
      </div>

      {/* Sidebar */}
      <div className="space-y-4">
        <ArrivalDeparture q={q} onSaved={onSaved} />
        <aside className="card p-4">
          <div className="mb-3 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-semibold text-gray-900"><ListChecks size={16} /> Tasks &amp; Comments</h3>
            <button onClick={onAddComment} className="btn-secondary text-xs"><Plus size={13} /> Add New</button>
          </div>
          {!comments.length ? (
            <div className="py-6 text-center">
              <CheckCircle2 className="mx-auto mb-1 text-green-400" size={28} />
              <p className="text-sm font-medium text-gray-700">All caught up!</p>
              <p className="text-xs text-gray-400">Add comments such as follow ups, required actions etc for better trip flow.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {openTasks.length > 0 && <p className="text-xs font-semibold uppercase text-amber-600">Demanding ({openTasks.length})</p>}
              {comments.map((c) => (
                <div key={c._id} className={cn('rounded-lg border p-2.5', c.isActionable && !c.isResolved ? 'border-amber-200 bg-amber-50/50' : 'border-gray-100')}>
                  <div className="flex items-start gap-2">
                    {c.isActionable && (
                      <button onClick={() => onToggleResolve(c._id, !c.isResolved)} title={c.isResolved ? 'Reopen' : 'Resolve'} className="mt-0.5">
                        {c.isResolved ? <CheckCircle2 size={15} className="text-green-500" /> : <Circle size={15} className="text-amber-500" />}
                      </button>
                    )}
                    <div className="flex-1">
                      <p className={cn('text-sm', c.isResolved && 'text-gray-400 line-through')}>{c.body}</p>
                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-gray-400">
                        <span>{c.createdBy?.name || 'You'}</span>
                        {c.dueDate && <span className="flex items-center gap-0.5"><Clock size={10} /> {format(new Date(c.dueDate), 'd MMM, h:mm a')}</span>}
                        {c.assignedTo && <span>→ {c.assignedTo.name}</span>}
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

// Editable arrival / departure logistics, saved onto the query.
function ArrivalDeparture({ q, onSaved }) {
  const [edit, setEdit] = useState(null); // 'arrival' | 'departure'
  const [form, setForm] = useState({});
  const mut = useMutation({
    mutationFn: () => queriesApi.update(q._id, { [edit]: form }),
    onSuccess: () => { toast.success('Saved'); setEdit(null); onSaved(); },
    onError: (e) => toast.error(e.message),
  });
  const open = (key) => { setForm(q[key] || {}); setEdit(key); };
  const Block = ({ k, title }) => {
    const v = q[k];
    const has = v && (v.reference || v.date || v.time || v.mode);
    return (
      <div className="card p-4">
        <div className="mb-1 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
          <button onClick={() => open(k)} className="text-gray-400 hover:text-brand-600"><Pencil size={13} /></button>
        </div>
        {has ? (
          <p className="text-sm text-gray-600">{[v.mode, v.reference, v.date && format(new Date(v.date), 'd MMM'), v.time].filter(Boolean).join(' · ')}</p>
        ) : <p className="text-sm text-gray-400">Not Set</p>}
      </div>
    );
  };
  return (
    <>
      <Block k="arrival" title="Arrival Details" />
      <Block k="departure" title="Departure Details" />
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit === 'departure' ? 'Departure Details' : 'Arrival Details'} width="max-w-md">
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div><label className="label">Mode</label><input className="input" value={form.mode || ''} onChange={(e) => setForm({ ...form, mode: e.target.value })} placeholder="Flight / Train" /></div>
            <div><label className="label">Reference</label><input className="input" value={form.reference || ''} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="6E-123 / PNR" /></div>
            <div><label className="label">Date</label><input type="date" className="input" value={form.date ? String(form.date).slice(0, 10) : ''} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
            <div><label className="label">Time</label><input className="input" value={form.time || ''} onChange={(e) => setForm({ ...form, time: e.target.value })} placeholder="14:30" /></div>
          </div>
          <div><label className="label">Notes</label><input className="input" value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></div>
          <div className="flex justify-end gap-2 pt-1"><button onClick={() => setEdit(null)} className="btn-secondary">Cancel</button><button onClick={() => mut.mutate()} disabled={mut.isPending} className="btn-primary">{mut.isPending ? 'Saving…' : 'Save'}</button></div>
        </div>
      </Modal>
    </>
  );
}

/* ------------------------------- All Quotes ------------------------------ */
const ord = (n) => (n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`);

// One row per night (even non-contiguous, even repeat stays at the same
// hotel) instead of one row per hotel option-group — matches how the
// Accommodation summary should read night-by-night. Price is that hotel
// group's total split evenly across its nights.
const inrAmt = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

// "1 room × ₹2,000", "1 AWEB × ₹800": what one night of this stay is charged for.
function roomBreakdown(h) {
  const lines = [];
  const rooms = Number(h?.rooms) || 0;
  if (rooms && h.ratePerNight) lines.push(`${rooms} room${rooms === 1 ? '' : 's'} × ${inrAmt(h.ratePerNight)}`);
  [['aweb', 'awebRate', 'AWEB'], ['cweb', 'cwebRate', 'CWEB'], ['cnb', 'cnbRate', 'CNB']].forEach(([n, r, label]) => {
    if (Number(h?.[n]) && h?.[r]) lines.push(`${h[n]} ${label} × ${inrAmt(h[r])}`);
  });
  return lines;
}

function nightlyHotelRows(hotels) {
  const rows = [];
  groupHotelOptions(hotels).forEach(({ base, opts }) => {
    const nights = (base.nights || []).slice().sort((a, b) => a - b);
    const count = Math.max(1, nights.length);
    const billed = Math.max(...opts.map((o) => o.amount || 0));
    nights.forEach((night) => rows.push({ night, opts, base, perNight: billed / count }));
  });
  return rows.sort((a, b) => a.night - b.night);
}

export function QuotesTab({ id, quotes, onShare, canConvert }) {
  // Default selection: the converted (accepted) quote, else the latest.
  const acceptedId = quotes.find((x) => x.status === 'accepted')?._id;
  const [selId, setSelId] = useState(null);
  const [editIncl, setEditIncl] = useState(false);
  const [showTnc, setShowTnc] = useState(false);
  const activeId = selId && quotes.some((x) => x._id === selId) ? selId : (acceptedId || quotes[0]?._id);
  const qc = useQueryClient();

  const { data: sel } = useQuery({ queryKey: ['quote-full', activeId], queryFn: () => quotesApi.get(activeId), enabled: !!activeId });
  // Dynamic default inclusion/exclusion lines from the master (Settings page).
  const { data: incExcData } = useQuery({
    queryKey: ['inclusion-exclusions', 'defaults'],
    queryFn: () => inclusionExclusionApi.list({ limit: 200 }),
    staleTime: 60_000,
  });
  const incExcItems = (incExcData?.data || []).filter((i) => i.isActive !== false);
  const defaultInclusions = incExcItems.filter((i) => i.type === 'inclusion').map((i) => i.text);
  const defaultExclusions = incExcItems.filter((i) => i.type === 'exclusion').map((i) => i.text);

  if (!quotes.length) {
    return (
      <div className="card p-8 text-center text-sm text-gray-400">
        No quotes yet. <Link to={`/trips/${id}/quote/new`} className="font-medium text-brand-600 hover:underline">Build the first itinerary &amp; quote.</Link>
      </div>
    );
  }

  const latestId = quotes[0]?._id; // list is sorted newest first
  const pkg = pkgOf(sel);
  const hotelTotal = hotelsBilledTotal(pkg?.hotels);
  const startDate = sel?.startDate ? new Date(sel.startDate) : null;

  // Transports + activities grouped by day number for the day-wise listing.
  const byDay = new Map();
  (pkg?.transports || []).forEach((t) => {
    const dayNos = Array.isArray(t.days) && t.days.length ? t.days : [t.day || 1];
    dayNos.forEach((d) => {
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push(t);
    });
  });
  (pkg?.activities || []).forEach((a) => {
    const dayNos = Array.isArray(a.days) && a.days.length ? a.days : [1];
    dayNos.forEach((d) => {
      if (!byDay.has(d)) byDay.set(d, []);
      byDay.get(d).push({ ...a, _isActivity: true });
    });
  });
  const dayGroups = [...byDay.entries()].sort((a, b) => a[0] - b[0]);

  // Effective inclusion/exclusion lists: quote-specific if set, else company defaults.
  const inclusions = sel?.inclusions?.length ? sel.inclusions
    : (defaultInclusions.length ? defaultInclusions : company.defaultInclusions);
  const exclusions = sel?.exclusions?.length ? sel.exclusions
    : (defaultExclusions.length ? defaultExclusions : company.defaultExclusions);

  return (
    <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-start lg:gap-5">
      {/* ---- Left: quote version list ---- */}
      <aside className="w-full shrink-0 lg:w-44">
        <Link to={`/trips/${id}/quote/new`} className="btn-secondary mb-3 flex w-full items-center justify-center gap-1 text-xs"><Plus size={13} /> New Quote</Link>
        <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
          {quotes.map((quote) => {
            const isSel = quote._id === activeId;
            const isConverted = quote.status === 'accepted';
            return (
              <button
                key={quote._id}
                onClick={() => setSelId(quote._id)}
                className={cn(
                  'block w-full border-l-[3px] px-3 py-2.5 text-left transition',
                  isSel ? 'border-brand-600 bg-brand-50/60' : 'border-transparent hover:bg-gray-50',
                )}
              >
                <p className={cn('flex items-center gap-1.5 text-lg font-bold leading-tight', isConverted ? 'text-green-600' : 'text-gray-800')}>
                  {(quote.pricing?.total || 0).toLocaleString('en-IN')}
                  {isConverted && <CheckCircle2 size={14} className="shrink-0 text-green-500" title="Used for conversion" />}
                </p>
                <p className="mt-0.5 text-[11px] text-gray-500">
                  {quote.startDate ? format(new Date(quote.startDate), 'd MMM') : 'Flexible'} • {(quote.nights || 0) + 1}D • {paxLabel(quote.pax) || '—'}
                </p>
                <p className="text-[10.5px] text-gray-400">{formatDistanceToNow(new Date(quote.createdAt), { addSuffix: true })}</p>
              </button>
            );
          })}
        </div>
      </aside>

      {/* ---- Right: selected quote detail ---- */}
      <div className="min-w-0 flex-1">
        {!sel ? (
          <div className="py-16 text-center text-gray-400">Loading quote…</div>
        ) : (
          <>
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-700">Package Quote Price</h3>
              <div className="flex items-center gap-2">
                <Link to={`/quotes/${sel._id}/edit`} className="btn-primary text-sm"><Pencil size={14} /> Edit Quote</Link>
                <button onClick={() => onShare(sel._id)} className="btn-secondary text-sm"><Share2 size={14} /> Share</button>
                <QuoteMenu quote={sel} />
              </div>
            </div>

            {/* Price banner — green when this quote won the conversion */}
            <div className={cn(
              'inline-block min-w-[320px] overflow-hidden rounded-lg border',
              sel.status === 'accepted' ? 'border-green-300' : 'border-gray-200',
            )}>
              {sel.status === 'accepted' && (
                <div className="border-b border-green-200 bg-green-50 px-4 py-1.5 text-xs font-semibold text-green-700">Used for Conversion</div>
              )}
              <div className="flex items-baseline gap-2 bg-white px-4 py-3">
                <span className="text-xs font-semibold text-gray-400">{sel.currency || 'INR'}</span>
                <span className="text-xl font-bold text-brand-700">{(sel.pricing?.total || 0).toLocaleString('en-IN')}</span>
                <span className="text-xs text-gray-500">(exc. GST)</span>
                <span className="text-gray-300">/</span>
                <span className="text-xs font-semibold text-gray-400">{sel.currency || 'INR'}</span>
                <span className="text-sm font-semibold text-gray-700">{(sel.pricing?.subtotal || 0).toLocaleString('en-IN')}</span>
                <span className="text-xs text-gray-400">(cost price)</span>
              </div>
            </div>

            <p className="mt-2 text-xs text-gray-400">
              Created {formatDistanceToNow(new Date(sel.createdAt), { addSuffix: true })}{sel.createdBy?.name ? ` by ${sel.createdBy.name}` : ''}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {sel._id === latestId && (
                <span className="inline-block rounded border border-gray-200 bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-500">Latest Quote</span>
              )}
              {canConvert && (
                <Link to={`/trips/${id}/convert/${sel._id}`} className="inline-flex items-center gap-1.5 rounded-lg border border-brand-200 bg-white px-3 py-1 text-xs font-semibold text-brand-700 shadow-sm transition hover:bg-brand-50">
                  <CheckCircle2 size={13} /> Convert using Quote
                </Link>
              )}
            </div>

            {/* Trip summary strip */}
            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-700">
              <span className="flex items-center gap-1.5"><Calendar size={14} className="text-gray-400" /> {startDate ? format(startDate, 'd MMM, yyyy') : 'Flexible'} for {(sel.nights || 0) + 1} Days</span>
              <span className="text-gray-300">•</span>
              <span className="flex items-center gap-1.5"><Users size={14} className="text-gray-400" /> {sel.pax?.adults || 0} Adult{(sel.pax?.adults || 0) !== 1 ? 's' : ''}{sel.pax?.children?.length ? `, ${sel.pax.children.length} Child${sel.pax.children.length !== 1 ? 'ren' : ''}` : ''}</span>
            </div>

            <h3 className="mt-5 text-base font-bold text-gray-900">Services</h3>

            {/* Accommodation */}
            {pkg?.hotels?.length > 0 && (
              <div className="mt-3">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><Bed size={15} className="text-brand-600" /></span>
                  <h4 className="font-semibold text-gray-900">Accommodation</h4>
                </div>
                <div className="rt-wrap card card-flush overflow-x-auto">
                  <table className="rt w-full text-sm">
                    <thead className="border-b border-gray-100 text-left text-xs text-gray-400">
                      <tr><th className="px-4 py-2 font-medium">Night</th><th className="px-4 py-2 font-medium">Hotel</th><th className="px-4 py-2 font-medium">Meal</th><th className="px-4 py-2 font-medium">Rooms</th><th className="px-4 py-2 text-right font-medium">Price</th></tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {nightlyHotelRows(pkg.hotels).map(({ night, opts, base, perNight }, i) => {
                        const uniq = (vals) => [...new Set(vals.filter(Boolean))];
                        return (
                          <tr key={i}>
                            <td data-th="Night" className="px-4 py-3 align-top">
                              <p className="font-medium text-gray-800">{ord(night)}</p>
                              {startDate ? <p className="text-xs text-gray-400">{format(addDays(startDate, night - 1), 'd MMM')}</p> : null}
                            </td>
                            <td data-card="title" className="px-4 py-3 align-top">
                              {opts.map((o, k) => (
                                <p key={k} className="font-medium text-gray-900">
                                  {k > 0 && <span className="mr-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">OR</span>}
                                  {o.hotelName}
                                </p>
                              ))}
                              <p className="text-xs text-gray-400">{uniq(opts.map((o) => o.city)).join(' / ')}{opts[0]?.stars ? `, ${opts[0].stars} Star` : ''}</p>
                            </td>
                            <td data-th="Meal" className="px-4 py-3 align-top text-gray-600">{uniq(opts.map((o) => o.mealPlan)).join(' / ') || '—'}</td>
                            <td data-th="Rooms" className="px-4 py-3 align-top">
                              <p className="text-gray-800">{uniq(opts.map((o) => `${o.rooms || 1} ${o.roomType || 'Room'}`)).join(' / ')}</p>
                              <p className="text-xs text-gray-400">{(base.paxPerRoom || 2) * (base.rooms || 1)} Pax{base.aweb ? ` +${base.aweb} AWEB` : ''}{base.cweb ? ` +${base.cweb} CWEB` : ''}{base.cnb ? ` +${base.cnb} CNB` : ''}</p>
                            </td>
                            <td data-th="Price" className="px-4 py-3 text-right align-top font-semibold text-gray-900">{perNight ? `₹${Math.round(perNight).toLocaleString('en-IN')}` : '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div className="mt-2 flex justify-end">
                  <span className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1 text-xs font-semibold text-gray-700">Total: {hotelTotal ? `₹${hotelTotal.toLocaleString('en-IN')}` : 'N/A'}</span>
                </div>
              </div>
            )}

            {/* Transportation & Activities */}
            {dayGroups.length > 0 && (
              <div className="mt-5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><Bus size={15} className="text-brand-600" /></span>
                  <h4 className="font-semibold text-gray-900">Transportation and Activities</h4>
                </div>
                <div className="space-y-3">
                  {dayGroups.map(([day, rows]) => (
                    <div key={day} className="flex gap-4">
                      <div className="w-24 shrink-0 pt-3">
                        <p className="text-sm font-semibold text-gray-800">{ord(day)} Day</p>
                        {startDate && <p className="text-xs text-gray-400">{format(addDays(startDate, day - 1), 'EEE, d MMM')}</p>}
                      </div>
                      <div className="card card-flush min-w-0 flex-1 divide-y divide-gray-100">
                        {rows.map((t, i) => {
                          const amt = (t.items || []).reduce((s, it) => s + (it.amount || 0), 0);
                          return (
                            <div key={i} className="flex flex-col gap-1.5 px-4 py-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
                              <div className="min-w-0">
                                <p className="font-medium text-gray-900">{(t._isActivity ? t.name : t.serviceLocation) || 'Service'}</p>
                                {t._isActivity
                                  ? (t.ticketType || t.slot) && <p className="text-xs text-gray-500">{[t.ticketType, t.slot].filter(Boolean).join(' · ')}</p>
                                  : t.serviceType && <p className="text-xs text-gray-500">{t.serviceType}</p>}
                              </div>
                              <div className="sm:shrink-0 sm:text-right">
                                <p className="text-sm text-gray-700">{(t.items || []).map((it) => `${it.qty || 1} ${it.type || (t._isActivity ? 'Ticket' : 'Vehicle')}`).join(', ') || '—'}</p>
                                <p className="text-xs font-semibold text-gray-900">{amt ? `₹${amt.toLocaleString('en-IN')}` : <span className="font-normal text-gray-400">N/A</span>}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Special inclusions + other services */}
            {(pkg?.inclusions?.length > 0 || pkg?.extras?.length > 0) && (
              <div className="mt-5">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><Sparkles size={15} className="text-brand-600" /></span>
                  <h4 className="font-semibold text-gray-900">Special Services</h4>
                </div>
                <div className="card card-flush divide-y divide-gray-100">
                  {(pkg.inclusions || []).map((inc, i) => (
                    <div key={`inc-${i}`} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{inc.service || 'Service'}</p>
                        <p className="text-xs text-gray-400">{[inc.hotelName, inc.night ? `Night ${inc.night}` : null].filter(Boolean).join(' • ') || 'Hotel inclusion'}</p>
                      </div>
                      <span className="font-semibold text-gray-800">{inc.price ? `₹${Number(inc.price).toLocaleString('en-IN')}` : '—'}</span>
                    </div>
                  ))}
                  {(pkg.extras || []).map((e, i) => (
                    <div key={`ext-${i}`} className="flex items-center justify-between px-4 py-2.5 text-sm">
                      <div>
                        <p className="font-medium text-gray-900">{e.label || 'Service'}</p>
                        <p className="text-xs text-gray-400">{[e.date ? format(new Date(e.date), 'd MMM') : null, e.comments].filter(Boolean).join(' • ') || 'Trip service'}</p>
                      </div>
                      <span className="font-semibold text-gray-800">{e.price ? `₹${Number(e.price).toLocaleString('en-IN')}` : '—'}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {!pkg?.hotels?.length && !dayGroups.length && !pkg?.inclusions?.length && !pkg?.extras?.length && (
              <div className="card mt-3 p-8 text-center text-sm text-gray-400">No services added to this quote yet.</div>
            )}

            {/* Inclusions / Exclusions — quote-specific if set, else company defaults */}
            <div className="mt-6">
              <div className="mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><CheckCircle2 size={15} className="text-brand-600" /></span>
                  <h4 className="font-semibold text-gray-900">Inclusions/Exclusions</h4>
                  {!sel?.inclusions?.length && !sel?.exclusions?.length && (
                    <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-[10.5px] font-medium text-gray-400">Default</span>
                  )}
                </div>
                <button onClick={() => setEditIncl(true)} className="btn-secondary text-xs"><Pencil size={12} /> Edit Inclusions/Exclusions</button>
              </div>
              <div className="card grid gap-6 p-5 sm:grid-cols-2">
                <div>
                  <p className="mb-2 border-b border-gray-100 pb-1 text-xs font-semibold text-brand-700">Inclusions</p>
                  <ul className="space-y-1.5">
                    {inclusions.map((x, i) => (
                      <li key={i} className="flex gap-2 text-[13px] text-gray-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-green-500" /> {x}
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="mb-2 border-b border-gray-100 pb-1 text-xs font-semibold text-red-600">Exclusions</p>
                  <ul className="space-y-1.5">
                    {exclusions.map((x, i) => (
                      <li key={i} className="flex gap-2 text-[13px] text-gray-700">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" /> {x}
                      </li>
                    ))}
                    <li className="flex gap-2 pt-1 text-[12px] font-medium text-amber-700">Anything not in inclusions is Excluded</li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Day-wise Schedule */}
            {sel?.days?.length > 0 && (
              <div className="mt-6">
                <div className="mb-2 flex items-center gap-2">
                  <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><CalendarDays size={15} className="text-brand-600" /></span>
                  <h4 className="font-semibold text-gray-900">Day-wise Schedule</h4>
                </div>
                <div className="card divide-y divide-gray-100 p-0">
                  {sel.days.map((d) => {
                    const dt = startDate ? addDays(startDate, (d.dayNumber || 1) - 1) : null;
                    return (
                      <div key={d._id || d.dayNumber} className="flex gap-4 px-5 py-4">
                        <div className="w-24 shrink-0 rounded-lg border border-sky-100 bg-sky-50/60 px-2 py-2.5 text-center">
                          <p className="text-xs font-bold tracking-wide text-sky-800">{ord(d.dayNumber)} Day</p>
                          {dt && (
                            <>
                              <p className="mt-1 text-[11px] text-gray-500">{format(dt, 'EEEE')}</p>
                              <p className="text-xs font-semibold text-gray-800">{format(dt, 'd MMM')}</p>
                              <p className="text-[10.5px] text-gray-400">{format(dt, 'yyyy')}</p>
                            </>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 pt-1">
                          <p className="font-semibold text-gray-900">{d.title || `Day ${d.dayNumber}`}</p>
                          {d.description ? (
                            <div className="mt-1 space-y-0.5">
                              {String(d.description).split('\n').filter(Boolean).map((line, li) => (
                                <p key={li} className="text-sm text-gray-600">- {line}</p>
                              ))}
                            </div>
                          ) : (
                            <p className="mt-1 text-sm text-gray-400">Leisure day — no services scheduled.</p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Terms and Conditions (collapsible) */}
            <div className="mt-6">
              <button onClick={() => setShowTnc((s) => !s)} className="mb-2 flex items-center gap-2">
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-50"><ScrollText size={15} className="text-brand-600" /></span>
                <h4 className="font-semibold text-gray-900">Terms and Conditions</h4>
                <ChevronDown size={15} className={cn('text-gray-400 transition-transform', showTnc && 'rotate-180')} />
              </button>
              {showTnc && (
                <div className="card space-y-4 p-5">
                  {(company.termsAndConditions || []).map((s) => (
                    <div key={s.heading}>
                      <p className="mb-1.5 text-[12.5px] font-bold uppercase tracking-wide text-gray-800">{s.heading}</p>
                      {s.intro && <p className="mb-1.5 text-[13px] leading-relaxed text-gray-600">{s.intro}</p>}
                      {s.table?.rows?.length > 0 && (
                        <table className="rt mb-2 w-full border-collapse text-[12px]">
                          <thead>
                            <tr>{s.table.headers?.map((h) => <th key={h} className="border border-gray-200 bg-gray-50 px-2 py-1 text-left font-semibold text-gray-700">{h}</th>)}</tr>
                          </thead>
                          <tbody>
                            {s.table.rows.map((r, ri) => (
                              <tr key={ri}>{r.map((c, ci) => <td key={ci} data-card={ci === 0 ? 'title' : undefined} data-th={ci === 0 ? undefined : s.table.headers?.[ci]} className="border border-gray-200 px-2 py-1 align-top text-gray-600">{c}</td>)}</tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                      <ul className="space-y-1">
                        {(s.items || []).map((x, i) => {
                          const idx = x.indexOf(': ');
                          return (
                            <li key={i} className="flex gap-2 text-[13px] leading-relaxed text-gray-600">
                              <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-gray-300" />
                              <span>
                                {idx > 0 && idx <= 45
                                  ? <><b className="text-gray-800">{x.slice(0, idx + 1)}</b> {x.slice(idx + 2)}</>
                                  : x}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {editIncl && sel && (
              <EditInclusionsModal
                quote={sel}
                defaults={{ inclusions, exclusions }}
                onClose={() => setEditIncl(false)}
                onSaved={() => {
                  setEditIncl(false);
                  qc.invalidateQueries({ queryKey: ['quote-full', activeId] });
                  qc.invalidateQueries({ queryKey: ['quotes', id] });
                }}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

// Edit the quote's inclusion/exclusion lists (one item per line). Saving a
// customized list stores it on the quote; the PDF and share views use it too.
function EditInclusionsModal({ quote, defaults, onClose, onSaved }) {
  const [incText, setIncText] = useState(defaults.inclusions.join('\n'));
  const [excText, setExcText] = useState(defaults.exclusions.join('\n'));
  const lines = (t) => t.split('\n').map((s) => s.trim()).filter(Boolean);

  const saveMut = useMutation({
    mutationFn: () => quotesApi.update(quote._id, { inclusions: lines(incText), exclusions: lines(excText) }),
    onSuccess: () => { toast.success('Inclusions/Exclusions updated'); onSaved(); },
    onError: (e) => toast.error(e.message || 'Could not save'),
  });

  return (
    <Modal open onClose={onClose} title="Edit Inclusions/Exclusions" width="max-w-3xl">
      <p className="mb-3 text-xs text-gray-400">One item per line. These are pre-filled with the standard list — add, edit or remove lines; the customized list is saved on this quote and used in the shared package &amp; PDF.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label">Inclusions</label>
          <textarea rows={12} className="input text-[13px]" value={incText} onChange={(e) => setIncText(e.target.value)} />
        </div>
        <div>
          <label className="label">Exclusions</label>
          <textarea rows={12} className="input text-[13px]" value={excText} onChange={(e) => setExcText(e.target.value)} />
        </div>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} className="btn-secondary">Cancel</button>
        <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn-primary">{saveMut.isPending ? 'Saving…' : 'Save'}</button>
      </div>
    </Modal>
  );
}

/* -------------------------------- New Quote ------------------------------ */
// Start a quote from an existing one (searchable suggestions) or from scratch.
function NewQuoteTab({ id, nights }) {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');
  const [debounced, setDebounced] = useState('');
  useEffect(() => {
    const t = setTimeout(() => setDebounced(term.trim()), 350);
    return () => clearTimeout(t);
  }, [term]);

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ['quote-suggestions', id, debounced, nights],
    queryFn: () => quotesApi.suggestions({ search: debounced || undefined, exclude: id, nights: nights || undefined, limit: 6 }),
  });

  const cloneMut = useMutation({
    mutationFn: (quoteId) => quotesApi.clone(quoteId, id),
    onSuccess: (q) => { toast.success('Quote created — review and adjust it'); navigate(`/quotes/${q._id}/edit`); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <div className="w-full">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-sm font-semibold text-slate-800">To create a quote you can start with the below suggestions.</p>
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input w-72"
            placeholder="Search by trip id or guest name"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
          />
          <Link to={`/trips/${id}/quote/new`} className="btn-primary inline-flex"><Plus size={15} /> Create Custom Quotation</Link>
        </div>
      </div>

      {isLoading ? (
        <div className="py-16 text-center text-slate-400">Loading suggestions…</div>
      ) : !suggestions.length ? (
        <div className="card p-10 text-center text-sm text-slate-400">
          {debounced ? 'No matching quotes found.' : `No past quotes with the same duration (${nights || 0}N) found — search above for any quote, or create a custom quotation.`}
        </div>
      ) : (
        suggestions.map((sq) => (
          <SuggestionCard key={sq._id} quote={sq} pending={cloneMut.isPending} onUse={() => cloneMut.mutate(sq._id)} />
        ))
      )}
    </div>
  );
}

function SuggestionCard({ quote, onUse, pending }) {
  const [view, setView] = useState('itinerary');
  const pkg = pkgOf(quote);
  const trip = quote.query;
  const dests = (trip?.destinations || []).map((d) => d.name).join(', ');

  // Day-wise lines: prefer the flattened itinerary, fall back to package transports.
  const days = quote.days?.length
    ? quote.days.map((d) => ({ day: d.dayNumber, title: d.title, sub: d.description }))
    : (pkg?.transports || []).map((t, i) => ({
        day: (Array.isArray(t.days) && t.days[0]) || t.day || i + 1,
        title: t.serviceLocation || `Day ${(Array.isArray(t.days) && t.days[0]) || t.day || i + 1}`,
        sub: t.serviceType,
      }));

  return (
    <div className="card mb-4 overflow-hidden">
      {/* Card header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50/70 px-4 py-2.5">
        <p className="text-sm text-slate-700"><span className="font-bold text-slate-900">{tripNo(trip?.queryNumber)}</span> • {[trip?.guest?.salutation, trip?.guest?.name].filter(Boolean).join(' ') || 'Guest'}</p>
        <div className="flex items-center gap-2 text-xs">
          {dests && <span className="font-medium text-slate-600">{dests}</span>}
          <span className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-semibold text-slate-500">{quote.nights || 0}N</span>
          <span className="rounded bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-700">₹{(quote.pricing?.total || 0).toLocaleString('en-IN')}</span>
        </div>
      </div>

      {/* Preview tabs */}
      <div className="flex gap-5 border-b border-slate-100 px-4">
        {['itinerary', 'hotels', 'details'].map((v) => (
          <button key={v} onClick={() => setView(v)} className={cn('border-b-2 py-2 text-sm font-medium capitalize', view === v ? 'border-brand-600 text-brand-700' : 'border-transparent text-slate-500 hover:text-slate-700')}>
            {v}
          </button>
        ))}
      </div>

      <div className="max-h-56 overflow-y-auto px-4 py-3">
        {view === 'itinerary' && (
          days.length ? (
            <div className="space-y-1.5">
              {days.map((d, i) => (
                <div key={i} className="flex items-start gap-2 text-sm">
                  <span className="mt-0.5 shrink-0 rounded border border-brand-200 bg-brand-50 px-1.5 py-0.5 text-[11px] font-semibold text-brand-700">Day {d.day}</span>
                  <span className="rounded bg-amber-50 px-2 py-0.5 text-[13px] text-slate-700">{d.title}{d.sub ? <span className="text-slate-400"> — {d.sub}</span> : null}</span>
                </div>
              ))}
            </div>
          ) : <p className="py-4 text-center text-xs text-slate-400">No itinerary in this quote.</p>
        )}
        {view === 'hotels' && (
          pkg?.hotels?.length ? (
            <div className="divide-y divide-slate-100">
              {groupHotelOptions(pkg.hotels).map(({ base, opts }, i) => (
                <div key={i} className="flex items-center justify-between py-2 text-sm">
                  <div>
                    <p className="font-medium text-slate-800">
                      {opts.map((o, k) => (
                        <span key={k}>
                          {k > 0 && <span className="mx-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-700">OR</span>}
                          {o.hotelName}
                        </span>
                      ))}
                    </p>
                    <p className="text-xs text-slate-400">{[...new Set(opts.map((o) => [o.city, o.roomType, o.mealPlan].filter(Boolean).join(' • ')))].join('  |  ')}</p>
                  </div>
                  <span className="text-xs text-slate-500">{(base.nights || []).length || 1}N • {base.rooms || 1} room(s)</span>
                </div>
              ))}
            </div>
          ) : <p className="py-4 text-center text-xs text-slate-400">No hotels in this quote.</p>
        )}
        {view === 'details' && (
          <div className="grid grid-cols-2 gap-3 py-1 text-sm sm:grid-cols-4">
            <div><p className="text-[11px] uppercase text-slate-400">Duration</p><p className="font-semibold text-slate-800">{(quote.nights || 0) + 1} Days</p></div>
            <div><p className="text-[11px] uppercase text-slate-400">Travelers</p><p className="font-semibold text-slate-800">{quote.pax?.adults || 0} Adult{(quote.pax?.adults || 0) !== 1 ? 's' : ''}{quote.pax?.children?.length ? `, ${quote.pax.children.length} Child` : ''}</p></div>
            <div><p className="text-[11px] uppercase text-slate-400">Package Price</p><p className="font-semibold text-slate-800">₹{(quote.pricing?.total || 0).toLocaleString('en-IN')}</p></div>
            <div><p className="text-[11px] uppercase text-slate-400">Options</p><p className="font-semibold text-slate-800">{quote.packages?.length || 1} Package{(quote.packages?.length || 1) !== 1 ? 's' : ''}</p></div>
          </div>
        )}
      </div>

      <button
        onClick={onUse}
        disabled={pending}
        className="block w-full border-t border-brand-100 bg-brand-50 py-2.5 text-center text-sm font-semibold text-brand-700 transition hover:bg-brand-100 disabled:opacity-50"
      >
        {pending ? 'Creating…' : 'Use this Quote'}
      </button>
    </div>
  );
}

/* ------------------------------- Accounting ------------------------------ */

function UpdateScheduleModal({ open, onClose, bookingId, totalAmount, existingRows, onSaved }) {
  const qc = useQueryClient();
  const [rows, setRows] = useState([]);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!open) return;
    setComment('');
    if (existingRows.length) {
      setRows(existingRows.map((r) => ({
        _id: r.paid ? r._id : undefined,
        amount: r.amount,
        dueDate: r.dueDate ? format(new Date(r.dueDate), 'yyyy-MM-dd') : '',
        paid: r.paid,
        percent: totalAmount ? +(r.amount / totalAmount * 100).toFixed(1) : 0,
      })));
    } else {
      // Default 2-instalment schedule: 50% now, 50% on trip start
      const half = Math.round(totalAmount / 2);
      setRows([
        { amount: half, dueDate: '', percent: 50, paid: false },
        { amount: totalAmount - half, dueDate: '', percent: 50, paid: false },
      ]);
    }
  }, [open, existingRows, totalAmount]);

  const ordLabel = (i, len) => {
    if (i === 0) return 'First';
    if (i === len - 1) return 'Last';
    return null;
  };

  const updateRow = (i, field, value) => {
    setRows((prev) => prev.map((r, idx) => {
      if (idx !== i) return r;
      const next = { ...r, [field]: value };
      if (field === 'amount') next.percent = totalAmount ? +(Number(value) / totalAmount * 100).toFixed(1) : 0;
      if (field === 'percent') next.amount = Math.round(totalAmount * Number(value) / 100);
      return next;
    }));
  };

  const addRow = () => setRows((prev) => [...prev, { amount: 0, dueDate: '', percent: 0, paid: false }]);
  const removeRow = (i) => setRows((prev) => prev.filter((_, idx) => idx !== i));

  const saveMut = useMutation({
    mutationFn: () => bookingsApi.updateInstalmentSchedule(bookingId, { instalments: rows, comment }),
    onSuccess: () => {
      toast.success('Instalment schedule updated');
      qc.invalidateQueries({ queryKey: ['inst'] });
      onSaved?.();
      onClose();
    },
    onError: (e) => toast.error(e.message || 'Could not save schedule'),
  });

  const rowsSum = rows.reduce((s, r) => s + (Number(r.amount) || 0), 0);
  const diff = totalAmount - rowsSum;

  return (
    <Modal open={open} onClose={onClose} title="Update Instalments Amount" width="max-w-2xl">
      <div className="space-y-4">
        {/* Total */}
        <div className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3">
          <p className="text-xs font-semibold text-slate-500 mb-1">Total Payment Amount (INR)</p>
          <p className="text-lg font-bold text-slate-900">{Number(totalAmount).toFixed(2)}</p>
        </div>

        {/* Instalment rows */}
        <div>
          <p className="text-sm font-semibold text-gray-800 mb-2">Instalments</p>
          <div className="rt-wrap rounded-lg border border-gray-200">
            <table className="rt w-full text-sm table-fixed">
              <colgroup>
                <col style={{ width: '80px' }} />
                <col style={{ width: '160px' }} />
                <col style={{ width: '100px' }} />
                <col />
                <col style={{ width: '28px' }} />
              </colgroup>
              <thead className="bg-slate-100 text-xs font-semibold text-slate-500">
                <tr>
                  <th className="px-3 py-2 text-left">#</th>
                  <th className="px-3 py-2 text-left">Amount (INR)</th>
                  <th className="px-3 py-2 text-left">%</th>
                  <th className="px-3 py-2 text-left">Due Date</th>
                  <th className="py-2" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {rows.map((r, i) => {
                  const lbl = ordLabel(i, rows.length);
                  return (
                    <tr key={i} className={r.paid ? 'bg-green-50/40' : ''}>
                      <td data-card="title" className="px-3 py-2.5 text-xs font-medium text-gray-500 align-middle">
                        <div>{i === 0 ? '1st' : i === 1 ? '2nd' : i === 2 ? '3rd' : `${i + 1}th`}</div>
                        {lbl && <div className="mt-0.5 text-[10px] rounded bg-slate-200 text-slate-600 px-1 inline-block">{lbl}</div>}
                      </td>
                      <td data-th="Amount (INR)" className="px-3 py-2.5 align-middle">
                        <input
                          type="number"
                          className="input w-full text-sm disabled:bg-slate-100 disabled:text-slate-500"
                          value={r.amount}
                          disabled={r.paid}
                          onChange={(e) => updateRow(i, 'amount', e.target.value)}
                        />
                      </td>
                      <td data-th="%" className="px-3 py-2.5 align-middle">
                        <input
                          type="number"
                          step="0.1"
                          className="input w-full text-sm disabled:bg-slate-100"
                          value={r.percent}
                          disabled={r.paid}
                          onChange={(e) => updateRow(i, 'percent', e.target.value)}
                        />
                      </td>
                      <td data-th="Due Date" className="px-3 py-2.5 align-middle">
                        {r.paid ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs text-gray-600">{r.dueDate ? format(new Date(r.dueDate), 'd MMM, yyyy') : '—'}</span>
                            <span className="rounded bg-green-100 text-green-700 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">Already Paid</span>
                          </div>
                        ) : (
                          <input
                            type="date"
                            className="input w-full text-sm"
                            value={r.dueDate}
                            onChange={(e) => updateRow(i, 'dueDate', e.target.value)}
                          />
                        )}
                      </td>
                      <td className="px-3 py-2.5">
                        {!r.paid && rows.filter((x) => !x.paid).length > 1 && (
                          <button onClick={() => removeRow(i)} className="text-rose-400 hover:text-rose-600 text-xs">✕</button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex items-center justify-between">
            <button onClick={addRow} className="text-xs text-brand-600 hover:underline">+ Add instalment</button>
            {Math.abs(diff) > 0 && (
              <span className={cn('text-xs font-medium', diff > 0 ? 'text-amber-600' : 'text-rose-600')}>
                {diff > 0 ? `Under by ₹${diff.toLocaleString('en-IN')}` : `Over by ₹${Math.abs(diff).toLocaleString('en-IN')}`}
              </span>
            )}
          </div>
        </div>

        {/* Comment */}
        <div>
          <label className="label">Comments</label>
          <textarea
            className="input min-h-[70px] resize-y"
            placeholder="Regarding payment or instalment changes..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => saveMut.mutate()} disabled={saveMut.isPending} className="btn-primary">
            {saveMut.isPending ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

function LogPaymentModal({ inst, onClose, onSaved, edit = false }) {
  const qc = useQueryClient();
  const [taxBill, setTaxBill] = useState(edit && (inst?.taxableValue || 0) > 0);
  const [f, setF] = useState({
    paidAmount: edit ? (inst?.paidAmount ?? inst?.amount ?? 0) : (inst?.amount || 0),
    paidOn: edit && inst?.paidOn ? format(new Date(inst.paidOn), "yyyy-MM-dd'T'HH:mm") : format(new Date(), "yyyy-MM-dd'T'HH:mm"),
    reference: (edit && inst?.reference) || '',
    taxableValue: edit && inst?.taxableValue ? inst.taxableValue : inst?.amount ? Math.round((inst.amount / 1.05) * 100) / 100 : 0,
    gstPercent: (edit && inst?.gstPercent) || 5,
  });
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));

  const taxAmount = taxBill ? Math.round(((Number(f.taxableValue) || 0) * (Number(f.gstPercent) || 0)) / 100 * 100) / 100 : 0;
  const finalAmount = taxBill ? Math.round(((Number(f.taxableValue) || 0) + taxAmount) * 100) / 100 : Number(f.paidAmount) || 0;
  const guard = usePaymentAmountGuard(inst, taxBill ? finalAmount : f.paidAmount);

  const mut = useMutation({
    mutationFn: () => {
      const payload = {
        ...guard.extra,
        paidOn: localInputToIso(f.paidOn),
        reference: f.reference,
        paidAmount: finalAmount,
        ...(taxBill ? { taxableValue: Number(f.taxableValue) || 0, gstPercent: Number(f.gstPercent) || 0, taxAmount } : {}),
      };
      return edit ? installmentsApi.editPayment(inst._id, payload) : installmentsApi.logPayment(inst._id, payload);
    },
    onSuccess: () => {
      toast.success(edit ? 'Payment updated' : 'Payment logged successfully');
      qc.invalidateQueries({ queryKey: ['inst'] });
      onSaved?.();
      onClose();
    },
    onError: (e) => toast.error(e.message || 'Could not log payment'),
  });

  if (!inst) return null;
  return (
    <Modal open onClose={onClose} title={edit ? 'Edit Payment' : 'Log Payment'} width="max-w-md">
      <div className="space-y-4">
        <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
          <p className="text-xs text-slate-500">Due Amount (INR)</p>
          <p className="text-xl font-bold text-slate-900">{(inst.amount || 0).toLocaleString('en-IN')}</p>
          {inst.dueDate && (
            <p className="mt-0.5 text-xs text-slate-400">Due: {format(new Date(inst.dueDate), 'd MMM, yyyy')}</p>
          )}
        </div>

        <label className="flex cursor-pointer items-center gap-2 text-sm font-medium text-slate-700">
          <input type="checkbox" checked={taxBill} onChange={(e) => setTaxBill(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600" />
          Tax Bill Amount (GST Inclusive)
        </label>

        {taxBill ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Taxable Value (INR)</label><input type="number" className="input" value={f.taxableValue} onChange={set('taxableValue')} /></div>
              <div><label className="label">GST %</label><input type="number" className="input" value={f.gstPercent} onChange={set('gstPercent')} /></div>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
              <div className="flex justify-between text-slate-500"><span>GST Amount</span><span>₹{taxAmount.toLocaleString('en-IN')}</span></div>
              <div className="mt-1 flex justify-between border-t border-slate-200 pt-1 font-semibold text-slate-900"><span>Total Paid Amount</span><span>₹{finalAmount.toLocaleString('en-IN')}</span></div>
            </div>
          </>
        ) : (
          <div>
            <label className="label">Paid Amount (INR)</label>
            <input type="number" min="0" className="input" value={f.paidAmount} onChange={set('paidAmount')} />
          </div>
        )}
        {guard.ui}

        <div>
          <label className="label">Paid On</label>
          <input type="datetime-local" className="input" value={f.paidOn} onChange={set('paidOn')} />
        </div>
        <div>
          <label className="label">Reference ID <span className="text-slate-400 text-xs">(optional)</span></label>
          <input className="input" placeholder="UTR / cheque / reference number" value={f.reference} onChange={set('reference')} />
        </div>
        <div className="flex justify-end gap-2 pt-1">
          <button onClick={onClose} className="btn-secondary">Cancel</button>
          <button onClick={() => mut.mutate()} disabled={mut.isPending || guard.blocked} className="btn-primary">
            {mut.isPending ? 'Saving…' : edit ? 'Save Changes' : 'Log Payment'}
          </button>
        </div>
      </div>
    </Modal>
  );
}

const ACCOUNTING_SECTIONS = [
  { key: 'payments', label: 'Payments' },
  { key: 'proforma', label: 'Proforma Invoice' },
  { key: 'profit', label: 'Profit Report' },
];

export function AccountingTab({ id, bookingId, totalAmount, query, quote }) {
  const [section, setSection] = useState('payments');
  return (
    <div className="flex flex-col gap-4 lg:flex-row lg:gap-6">
      <aside className="-mx-1 flex w-full gap-1 no-scrollbar overflow-x-auto px-1 pb-1 lg:mx-0 lg:w-44 lg:shrink-0 lg:flex-col lg:gap-0 lg:space-y-1 lg:overflow-visible lg:px-0 lg:pb-0">
        {ACCOUNTING_SECTIONS.map((s) => (
          <button
            key={s.key}
            onClick={() => setSection(s.key)}
            className={cn(
              'block shrink-0 whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm lg:w-full font-semibold',
              section === s.key ? 'border-l-2 border-brand-600 bg-brand-50 text-brand-700' : 'text-gray-600 hover:bg-gray-50'
            )}
          >
            {s.label}
          </button>
        ))}
      </aside>
      <div className="min-w-0 flex-1">
        {section === 'payments' && <PaymentsSection id={id} bookingId={bookingId} totalAmount={totalAmount} query={query} quote={quote} />}
        {section === 'proforma' && <ProformaSection queryId={id} />}
        {section === 'profit' && <ProfitSection queryId={id} onGoToPayments={() => setSection('payments')} />}
      </div>
    </div>
  );
}

// Admin-only: charge something on top of the package (a late add-on activity,
// a room upgrade, an extra transfer…). It joins the trip total and becomes its
// own instalment, so it is collected and tracked like any other due.
function AddExtraModal({ open, onClose, bookingId, startDate, onSaved }) {
  const [f, setF] = useState({ label: '', amount: '', dueDate: '', note: '' });
  useEffect(() => {
    if (open) setF({ label: '', amount: '', dueDate: startDate ? String(startDate).slice(0, 10) : format(new Date(), 'yyyy-MM-dd'), note: '' });
  }, [open, startDate]);
  const set = (k) => (e) => setF((s) => ({ ...s, [k]: e.target.value }));
  const mut = useMutation({
    mutationFn: () => bookingsApi.addExtra(bookingId, {
      label: f.label.trim(), amount: Number(f.amount), dueDate: f.dueDate || undefined, note: f.note.trim() || undefined,
    }),
    onSuccess: (res) => { toast.success(`Added ₹${Number(f.amount).toLocaleString('en-IN')} for ${f.label.trim()}`); onSaved?.(res); onClose(); },
    onError: (e) => toast.error(e.message || 'Could not add the extra charge'),
  });
  const valid = f.label.trim() && Number(f.amount) > 0;
  return (
    <Modal open={open} onClose={onClose} title="Add Extra Charge">
      <p className="mb-4 text-sm text-gray-500">
        For anything sold on top of the package — an added activity, a room upgrade, an extra transfer. It is added to the trip total and scheduled as its own instalment.
      </p>
      <div className="space-y-4">
        <div>
          <label className="label">What is it for?</label>
          <input className="input" value={f.label} onChange={set('label')} placeholder="e.g. Scuba diving at Ari Atoll for 2" autoFocus />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div><label className="label">Amount (INR)</label><input type="number" min="1" className="input" value={f.amount} onChange={set('amount')} placeholder="0" /></div>
          <div><label className="label">Due date</label><input type="date" className="input" value={f.dueDate} onChange={set('dueDate')} /></div>
        </div>
        <div>
          <label className="label">Note (optional)</label>
          <textarea rows={2} className="input" value={f.note} onChange={set('note')} placeholder="Shown with the instalment" />
        </div>
      </div>
      <div className="mt-6 flex justify-end gap-2">
        <button onClick={onClose} className="btn-secondary" disabled={mut.isPending}>Cancel</button>
        <button onClick={() => mut.mutate()} className="btn-primary" disabled={!valid || mut.isPending}>{mut.isPending ? 'Adding…' : 'Add Charge'}</button>
      </div>
    </Modal>
  );
}

function PaymentsSection({ id, bookingId, totalAmount, query, quote }) {
  const qc = useQueryClient();
  const { hasRole } = useAuth();
  const isAdmin = hasRole('admin');
  const undoMut = useMutation({
    mutationFn: (instId) => installmentsApi.undoPayment(instId),
    onSuccess: () => { toast.success('Payment undone — instalment is back to due'); qc.invalidateQueries({ queryKey: ['inst', id] }); },
    onError: (e) => toast.error(e.message || 'Could not undo the payment'),
  });
  const confirmUndo = (r) => {
    if (window.confirm(`Undo the logged payment of ₹${(r.paidAmount || 0).toLocaleString('en-IN')}? Its ledger entry is removed and the instalment goes back to due.`)) {
      undoMut.mutate(r._id);
    }
  };
  const { data, isLoading } = useQuery({ queryKey: ['inst', id], queryFn: () => installmentsApi.list({ query: id, direction: 'incoming', limit: 100 }) });
  const verifyMut = useMutation({
    mutationFn: (instId) => installmentsApi.verify(instId),
    onSuccess: () => { toast.success('Payment verified'); qc.invalidateQueries({ queryKey: ['inst', id] }); },
    onError: (e) => toast.error(e.message || 'Could not verify'),
  });
  const rows = data?.data || [];
  // The trip page does not pass the booking down; the instalments know it.
  const firstBooking = rows[0]?.booking;
  const bId = bookingId || (firstBooking && typeof firstBooking === 'object' ? firstBooking._id : firstBooking);
  const { data: booking } = useQuery({ queryKey: ['booking', bId], queryFn: () => bookingsApi.get(bId), enabled: !!bId });
  const extras = booking?.extras || [];
  const extrasTotal = extras.reduce((s, e) => s + (e.amount || 0), 0);
  const extraInstIds = new Set(extras.map((e) => String(e.installment)));
  const [extraOpen, setExtraOpen] = useState(false);
  const refreshMoney = () => {
    qc.invalidateQueries({ queryKey: ['inst', id] });
    qc.invalidateQueries({ queryKey: ['booking', bId] });
    qc.invalidateQueries({ queryKey: ['query', id] });
  };
  const removeExtraMut = useMutation({
    mutationFn: (extraId) => bookingsApi.removeExtra(bId, extraId),
    onSuccess: () => { toast.success('Extra charge removed'); refreshMoney(); },
    onError: (e) => toast.error(e.message || 'Could not remove the extra charge'),
  });
  const paidTotal = rows.reduce((s, r) => s + (r.paidAmount || 0), 0);
  const scheduleTotal = rows.reduce((s, r) => s + (r.amount || 0), 0);
  const effectiveTotal = booking?.totalAmount || totalAmount || scheduleTotal;
  const packageTotal = Math.max(0, effectiveTotal - extrasTotal);
  const dt = (d) => (d ? format(new Date(d), 'd MMM, yyyy') : '—');
  const STATUS = { paid: 'text-green-700 bg-green-50', overdue: 'text-rose-700 bg-rose-50', unverified: 'text-amber-700 bg-amber-50', upcoming: 'text-slate-600 bg-slate-100' };
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [payInst, setPayInst] = useState(null); // instalment being paid
  const [editInst, setEditInst] = useState(null); // logged payment being corrected
  // One GST invoice per payment received — raised against the individual
  // instalment as soon as that instalment is paid, not once the whole trip is.
  const [gstInst, setGstInst] = useState(null);
  // { installment, templateKey } — which payment row and which stage template.
  const [wa, setWa] = useState(null);

  const openReceipt = async (r) => {
    const t = toast.loading('Preparing receipt…');
    try {
      openDocument(await installmentsApi.receipt(r._id));
    } catch {
      toast.error('Could not generate the receipt');
    } finally {
      toast.dismiss(t);
    }
  };

  return (
    <div>
      <div className="min-w-0 flex-1">
        <h3 className="mb-3 font-semibold text-gray-900">Payments from customer</h3>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white px-5 py-3">
          <div>
            <p className="text-xs uppercase tracking-wide text-gray-400">INR</p>
            <p className="text-xl font-bold text-gray-900">
              <span className="text-green-600">+ {paidTotal.toLocaleString('en-IN')}</span>
              {' '}<span className="text-gray-300">/</span>{' '}
              {effectiveTotal.toLocaleString('en-IN')}
            </p>
            {extrasTotal > 0 && (
              <p className="mt-0.5 text-xs text-gray-500">
                Package {packageTotal.toLocaleString('en-IN')} <span className="text-gray-300">+</span> Extras {extrasTotal.toLocaleString('en-IN')}
              </p>
            )}
          </div>
          <div className="flex flex-col items-end gap-2">
            {isAdmin && bId && (
              <button onClick={() => setExtraOpen(true)} className="btn-secondary text-sm" title="Charge something on top of the package (admin only)">
                <Plus size={14} /> Add Extra Charge
              </button>
            )}
            <p className="text-xs text-gray-400">Raise a GST invoice against each payment once it is logged.</p>
          </div>
        </div>
        {extras.length > 0 && (
          <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50/50 px-5 py-3">
            <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-amber-700">Extra charges</p>
            <ul className="divide-y divide-amber-100">
              {extras.map((e) => {
                const inst = rows.find((r) => String(r._id) === String(e.installment));
                const paid = !!inst?.paid || (inst?.paidAmount || 0) > 0;
                return (
                  <li key={e._id} className="flex flex-wrap items-center justify-between gap-2 py-1.5 text-sm">
                    <div className="min-w-0">
                      <span className="font-medium text-gray-900">{e.label}</span>
                      {e.note && <span className="text-gray-500"> — {e.note}</span>}
                      <div className="text-[11px] text-gray-400">
                        Added by {e.addedBy?.name || '—'}{e.createdAt ? ` • ${format(new Date(e.createdAt), 'd MMM, yyyy')}` : ''}{paid ? ' • paid' : ''}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-gray-900">₹{(e.amount || 0).toLocaleString('en-IN')}</span>
                      {isAdmin && !paid && (
                        <button
                          onClick={() => {
                            if (window.confirm(`Remove the extra charge "${e.label}" of ₹${(e.amount || 0).toLocaleString('en-IN')}? Its instalment is deleted and the trip total goes down.`)) removeExtraMut.mutate(e._id);
                          }}
                          disabled={removeExtraMut.isPending}
                          className="text-xs font-medium text-rose-600 hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {isLoading ? <div className="py-10 text-center text-gray-400">Loading…</div> : !rows.length ? (
          <div className="card p-8 text-center text-sm text-gray-400">No instalment schedule yet. It is generated when the booking is created.</div>
        ) : (
          <div className="rt-wrap card card-flush overflow-x-auto">
            <ClientPaged rows={rows}>{(pageRows) => (
            <table className="rt w-full text-sm">
              <thead className="bg-slate-100 text-left text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3">Amount (INR)</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Comments</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {pageRows.map((r) => (
                  <tr key={r._id}>
                    <td data-card="title" className="px-4 py-3 text-base font-semibold text-gray-900">
                      {(r.amount || 0).toLocaleString('en-IN')}
                      {extraInstIds.has(String(r._id)) && (
                        <span className="ml-2 align-middle rounded bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-700">Extra</span>
                      )}
                    </td>
                    <td data-th="Status" className="px-4 py-3">
                      {r.paid ? (
                        <>
                          <span className="inline-block rounded bg-green-50 px-2 py-0.5 text-xs font-medium text-green-700">
                            Paid: {r.paidOn ? format(new Date(r.paidOn), 'd MMM, yyyy') : dt(r.dueDate)}
                          </span>
                          {r.paidAmount ? <p className="mt-0.5 text-xs text-green-600">₹{r.paidAmount.toLocaleString('en-IN')}</p> : null}
                          {(r.creditAccount || r.debitAccount) && (
                            <p className="mt-0.5 max-w-[220px] text-xs text-slate-400">{[r.creditAccount, r.debitAccount].filter(Boolean).join(' → ')}</p>
                          )}
                        </>
                      ) : (
                        <span className={cn('rounded px-2 py-0.5 text-xs font-medium capitalize', STATUS[r.status] || 'bg-slate-100')}>{r.status}</span>
                      )}
                    </td>
                    <td data-th="Due Date" className="px-4 py-3 text-gray-600">{dt(r.dueDate)}</td>
                    <td data-th="Comments" className="px-4 py-3 text-gray-400 text-xs">
                      {r.comments?.length ? r.comments[r.comments.length - 1].body : <span className="text-gray-300">—</span>}
                    </td>
                    <td className="px-4 py-3 text-right">
                      {!r.paid ? (
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => setPayInst(r)}
                            className="rounded border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                          >
                            + Add Payment
                          </button>
                          <button
                            // First unpaid row = the initial payment request; later ones chase the next instalment.
                            onClick={() => setWa({ installment: r, templateKey: rows.some((x) => x.paid) ? 'next_instalment' : 'payment_request' })}
                            title="Send a WhatsApp payment request for this instalment"
                            className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <MessageSquare size={12} className="mr-1 inline" /> Ask
                          </button>
                        </div>
                      ) : r.status === 'unverified' ? (
                        // Logged but not yet checked — Sembark-style amber pill,
                        // admin-only; docs unlock after verification. A mistaken
                        // entry can still be corrected or undone here.
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          {isAdmin ? (
                            <button
                              onClick={() => verifyMut.mutate(r._id)}
                              disabled={verifyMut.isPending}
                              className="flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                            >
                              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-500 text-[9px] text-white">✓</span>
                              {verifyMut.isPending ? 'Verifying…' : 'Verify Payment'}
                            </button>
                          ) : (
                            <span className="text-xs font-medium text-amber-600">Awaiting admin verification</span>
                          )}
                          {isAdmin && (
                            <>
                              <button onClick={() => setEditInst(r)} title="Correct the logged payment" className="rounded border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:text-brand-700">
                                <Pencil size={11} className="mr-1 inline" /> Edit
                              </button>
                              <button onClick={() => confirmUndo(r)} disabled={undoMut.isPending} title="Undo this payment entirely" className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100">
                                Undo
                              </button>
                            </>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-start justify-end gap-1.5">
                          <span className="text-right">
                            <span className="flex items-center gap-1.5 rounded-lg border border-green-200 bg-green-50 px-3 py-1.5 text-xs font-semibold text-green-700">
                              <span className="flex h-3.5 w-3.5 items-center justify-center rounded-full bg-green-600 text-[9px] text-white">✓</span> Verified
                            </span>
                            <span className="mt-0.5 block text-[10.5px] text-slate-400">by {r.verifiedBy?.name || 'admin'}</span>
                          </span>
                          <button
                            onClick={() => openReceipt(r)}
                            title="Download the payment receipt PDF"
                            className="rounded border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:text-brand-700"
                          >
                            <FileText size={12} className="mr-1 inline" /> Receipt
                          </button>
                          <button
                            onClick={() => setGstInst(r)}
                            title="Create / download the GST tax invoice for this payment"
                            className="rounded border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                          >
                            <FileText size={12} className="mr-1 inline" /> GST Invoice
                          </button>
                          <button
                            onClick={() => setWa({ installment: r, templateKey: 'payment_receipt' })}
                            title="Send the payment receipt over WhatsApp"
                            className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-100"
                          >
                            <MessageSquare size={12} className="mr-1 inline" /> WhatsApp
                          </button>
                          {isAdmin && (
                            <>
                              <button onClick={() => setEditInst(r)} title="Correct the logged payment" className="rounded border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-600 hover:text-brand-700">
                                <Pencil size={11} className="mr-1 inline" /> Edit
                              </button>
                              <button onClick={() => confirmUndo(r)} disabled={undoMut.isPending} title="Undo this payment entirely" className="rounded border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-100">
                                Undo
                              </button>
                            </>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            )}</ClientPaged>
          </div>
        )}

        {bookingId && (
          <div className="mt-3">
            <button onClick={() => setScheduleOpen(true)} className="btn-secondary text-sm">
              Update Payment / Instalments
            </button>
          </div>
        )}
      </div>

      {bookingId && (
        <UpdateScheduleModal
          open={scheduleOpen}
          onClose={() => setScheduleOpen(false)}
          bookingId={bookingId}
          totalAmount={effectiveTotal}
          existingRows={rows}
        />
      )}
      {bId && (
        <AddExtraModal
          open={extraOpen}
          onClose={() => setExtraOpen(false)}
          bookingId={bId}
          startDate={booking?.startDate}
          onSaved={refreshMoney}
        />
      )}
      {payInst && (
        <LogPaymentModal
          inst={payInst}
          onClose={() => setPayInst(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ['inst', id] })}
        />
      )}
      {editInst && (
        <LogPaymentModal
          edit
          inst={editInst}
          onClose={() => setEditInst(null)}
          onSaved={() => qc.invalidateQueries({ queryKey: ['inst', id] })}
        />
      )}
      <GstInvoiceModal
        installment={gstInst ? { ...gstInst, query: id, booking: bookingId } : null}
        open={!!gstInst}
        onClose={() => setGstInst(null)}
      />
      {wa && (
        <SendWhatsAppModal
          ctx={{
            query,
            quote,
            installment: wa.installment,
            // Same PayU pattern the Share Package email/WhatsApp already uses.
            links: company.paymentBaseUrl ? { payment: company.paymentBaseUrl } : {},
          }}
          defaultKey={wa.templateKey}
          onClose={() => setWa(null)}
        />
      )}
    </div>
  );
}

/* ---------------------------------- Docs --------------------------------- */
export function DocsTab({ quotes, queryId }) {
  const accepted = quotes.find((x) => x.status === 'accepted') || quotes[0];
  if (!accepted) return <div className="card p-8 text-center text-sm text-gray-400">No quote to generate documents from yet.</div>;
  return (
    <div className="space-y-4">
      <DocsVouchers queryId={queryId} quotes={quotes} />
      <div className="flex flex-wrap gap-2">
        <Link to={`/quotes/${accepted._id}/quotation`} className="card flex items-center gap-2 px-4 py-3 text-sm font-medium text-gray-800 hover:border-brand-300"><FileText size={15} className="text-brand-500" /> Quotation Document <ChevronRight size={14} className="text-gray-400" /></Link>
        <Link to={`/quotes/${accepted._id}`} className="card flex items-center gap-2 px-4 py-3 text-sm font-medium text-gray-800 hover:border-brand-300"><Share2 size={15} className="text-brand-500" /> Share package (WhatsApp / Email / PDF) <ChevronRight size={14} className="text-gray-400" /></Link>
      </div>
    </div>
  );
}

/* -------------------------------- Activities ------------------------------ */
export function ActivitiesTab({ id }) {
  const { data: items = [], isLoading } = useQuery({ queryKey: ['activity-log', id], queryFn: () => activityLogApi.list(id) });
  if (isLoading) return <div className="py-10 text-center text-gray-400">Loading…</div>;
  if (!items.length) return <div className="card p-8 text-center text-sm text-gray-400">No activity recorded yet.</div>;
  return (
    <div className="card p-5">
      <h3 className="mb-3 flex items-center gap-2 font-semibold text-gray-900"><History size={16} /> Activities <span className="text-sm font-normal text-gray-400">({items.length})</span></h3>
      <ul className="space-y-2.5">
        {items.map((a) => (
          <li key={a._id} className="flex items-start gap-2 text-sm">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-400" />
            <span className="text-gray-700"><b>{a.user?.name || 'System'}</b> {a.message} <span className="text-xs text-gray-400">· {format(new Date(a.createdAt), 'd MMM yyyy, h:mm a')}</span></span>
          </li>
        ))}
      </ul>
    </div>
  );
}
