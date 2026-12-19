import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { installmentsApi } from '../../api/installments.js';

const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString('en-IN')}`;

/**
 * Checks the amount typed in a Log / Edit Payment form: it must be more than 0 and, for a
 * customer payment, no more than the balance still due on the booking — unless the user ticks
 * "Advance / excess received" and gives a reason. The server applies the same rule.
 * Returns the hint/confirmation block to show under the amount box, whether Save is blocked,
 * and the extra fields to send with the payment.
 */
export function usePaymentAmountGuard(inst, amount) {
  const [excess, setExcess] = useState(false);
  const [reason, setReason] = useState('');
  const { data: bal } = useQuery({
    queryKey: ['inst-balance', inst?._id],
    queryFn: () => installmentsApi.balance(inst._id),
    enabled: !!inst?._id,
  });

  const n = Number(amount);
  const incoming = inst?.direction !== 'outgoing';
  // Booking balance when known; otherwise the instalment itself is the limit.
  const limit = bal?.balanceDue != null ? bal.balanceDue : (Number(inst?.amount) || 0);
  const limitLabel = bal?.balanceDue != null ? 'the balance due' : 'this instalment';
  const notPositive = !(Number.isFinite(n) && n > 0);
  const over = !notPositive && limit > 0 && n > limit + 0.5;
  const canConfirm = incoming && over;
  const confirmed = canConfirm && excess && reason.trim().length >= 3;
  const blocked = notPositive || (over && !confirmed);

  const ui = (
    <div className="mt-1 space-y-1.5">
      {bal?.balanceDue != null && <p className="text-xs text-slate-500">Balance due is {inr(bal.balanceDue)}</p>}
      {amount !== '' && notPositive && <p className="text-xs font-medium text-rose-600">Amount must be more than 0.</p>}
      {over && (
        <p className="text-xs font-medium text-rose-600">
          {inr(n)} is more than {limitLabel} ({inr(limit)}).
        </p>
      )}
      {canConfirm && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-amber-800">
            <input type="checkbox" checked={excess} onChange={(e) => setExcess(e.target.checked)} className="h-3.5 w-3.5 rounded border-slate-300" />
            Advance / excess received
          </label>
          {excess && (
            <input className="input mt-1.5 text-sm" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Reason (required)" />
          )}
        </div>
      )}
    </div>
  );

  return { ui, blocked, extra: confirmed ? { excess: true, excessReason: reason.trim() } : {} };
}
