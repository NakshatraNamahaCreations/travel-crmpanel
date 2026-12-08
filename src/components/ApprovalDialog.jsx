import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { ShieldCheck, Send, Loader2, X, Pencil, Trash2 } from 'lucide-react';
import { onApprovalRequest } from '../lib/approvalBus.js';
import { api } from '../api/client.js';

/**
 * "Admin approval needed": shown when a non-admin saves an edit or deletes something.
 * Step 1 sends the request (the admins get a code in the CRM bell and by email); step 2 takes
 * the code the admin tells them. On success the original save is repeated automatically.
 */
export default function ApprovalDialog() {
  const [queue, setQueue] = useState([]);
  const req = queue[0];
  const [sent, setSent] = useState(null); // { id, admins, emailed }
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  useEffect(() => onApprovalRequest((r) => setQueue((q) => [...q, r])), []);
  useEffect(() => { setSent(null); setCode(''); setError(''); }, [req]);
  useEffect(() => { if (sent) setTimeout(() => input.current?.focus(), 50); }, [sent]);

  if (!req) return null;
  const isDelete = req.action === 'delete';

  const close = (ok) => {
    req.resolve(ok);
    setQueue((q) => q.slice(1));
  };

  const send = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await api.post('/approvals/request', { action: req.action, resource: req.resource }).then((x) => x.data.data);
      setSent(r);
    } catch (e) {
      setError(e.message || 'Could not send the request');
    } finally {
      setBusy(false);
    }
  };

  const verify = async (e) => {
    e?.preventDefault();
    if (code.length !== 6) return;
    setBusy(true);
    setError('');
    try {
      await api.post('/approvals/verify', { id: sent.id, code });
      toast.success('Approved. You can make changes for the next 15 minutes.');
      close(true);
    } catch (err) {
      const msg = err.message || 'Wrong code';
      setError(msg);
      setCode('');
      if (/expired|Ask your admin again/i.test(msg)) setSent(null);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true" aria-labelledby="approval-title">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="flex items-start gap-3 border-b border-slate-100 px-5 py-4">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 ${isDelete ? 'bg-red-50 text-red-600 ring-red-100' : 'bg-amber-50 text-amber-600 ring-amber-100'}`}>
            {isDelete ? <Trash2 size={19} /> : <Pencil size={19} />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="approval-title" className="text-[16px] font-bold text-slate-900">Admin approval needed</h2>
            <p className="mt-0.5 text-[13px] text-slate-500">
              To {isDelete ? 'delete' : 'edit'} <b className="text-slate-800">{req.label || 'this item'}</b> you need a code from your admin.
            </p>
          </div>
          <button type="button" onClick={() => close(false)} className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="Cancel"><X size={18} /></button>
        </div>

        <div className="px-5 py-5">
          {!sent ? (
            <>
              <ol className="space-y-1.5 text-[13px] text-slate-600">
                <li><b className="text-slate-800">1.</b> Click <b>Ask admin</b>. Your admin gets a 6-digit code in the CRM and by email.</li>
                <li><b className="text-slate-800">2.</b> Ask your admin for the code (call or message them).</li>
                <li><b className="text-slate-800">3.</b> Type it here. You can then {isDelete ? 'delete' : 'edit'} this item for 15 minutes.</li>
              </ol>
              {error && <p className="mt-3 text-sm font-medium text-red-600">{error}</p>}
              <div className="mt-5 flex justify-end gap-2">
                <button type="button" className="btn-secondary" onClick={() => close(false)}>Cancel</button>
                <button type="button" className="btn-primary" disabled={busy} onClick={send}>
                  {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Ask admin
                </button>
              </div>
            </>
          ) : (
            <form onSubmit={verify}>
              <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-[13px] text-emerald-900">
                Request sent to <b>{sent.admins?.length ? sent.admins.join(', ') : 'your admin'}</b>
                {sent.emailed ? ' (CRM bell and email)' : ' (CRM bell)'}. The code works for 10 minutes.
              </p>
              <label className="label mt-4" htmlFor="approval-code">Code from your admin</label>
              <input
                id="approval-code"
                ref={input}
                className="input text-center font-mono text-2xl tracking-[0.5em]"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                placeholder="••••••"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              />
              {error && <p className="mt-2 text-sm font-medium text-red-600">{error}</p>}
              <div className="mt-5 flex items-center justify-between gap-2">
                <button type="button" className="text-xs font-semibold text-brand-600 hover:underline" disabled={busy} onClick={send}>Send again</button>
                <div className="flex gap-2">
                  <button type="button" className="btn-secondary" onClick={() => close(false)}>Cancel</button>
                  <button type="submit" className="btn-primary" disabled={busy || code.length !== 6}>
                    {busy ? <Loader2 size={15} className="animate-spin" /> : <ShieldCheck size={15} />} Verify &amp; continue
                  </button>
                </div>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
