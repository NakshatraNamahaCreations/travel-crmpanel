import { useState, useEffect } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../../api/client.js';
import { cn } from '../../lib/cn.js';

// Qualified / Not Qualified / Not Answered for one lead. Clicking the chosen one again clears
// it. For Meta leads the server also passes the mark to Meta when the integration is set up;
// the small tick / warning after the buttons says whether that worked.

export const LEAD_QUALITIES = [
  { key: 'qualified', label: 'Qualified', on: 'border-emerald-500 bg-emerald-500 text-white', off: 'hover:border-emerald-400 hover:text-emerald-700' },
  { key: 'not_qualified', label: 'Not Qualified', on: 'border-rose-500 bg-rose-500 text-white', off: 'hover:border-rose-400 hover:text-rose-700' },
  { key: 'not_answered', label: 'Not Answered', on: 'border-amber-500 bg-amber-500 text-white', off: 'hover:border-amber-400 hover:text-amber-700' },
];

export default function LeadQualityToggle({ queryId, value, size = 'sm', invalidate = [] }) {
  const qc = useQueryClient();
  const [current, setCurrent] = useState(value || null);
  useEffect(() => setCurrent(value || null), [value]);

  const save = useMutation({
    mutationFn: (quality) => api.patch(`/queries/${queryId}/quality`, { quality }).then((r) => r.data.data),
    onMutate: (quality) => {
      const prev = current;
      setCurrent(quality ? { ...(current || {}), status: quality, sentToMetaAt: undefined, metaError: undefined } : null);
      return { prev };
    },
    onSuccess: (lq) => {
      setCurrent(lq);
      if (lq?.metaError) toast.error(`Saved, but not sent to Meta: ${lq.metaError}`, { duration: 7000 });
      invalidate.forEach((k) => qc.invalidateQueries({ queryKey: k }));
    },
    onError: (e, _q, ctx) => {
      setCurrent(ctx?.prev || null);
      toast.error(e?.response?.data?.message || 'Could not save the lead quality');
    },
  });

  const status = current?.status;
  return (
    <div className="flex flex-wrap items-center gap-1" onClick={(e) => e.stopPropagation()}>
      {LEAD_QUALITIES.map((q) => (
        <button
          key={q.key}
          type="button"
          disabled={save.isPending}
          onClick={() => save.mutate(status === q.key ? null : q.key)}
          className={cn(
            'whitespace-nowrap rounded-full border font-medium transition-colors disabled:opacity-60',
            size === 'sm' ? 'px-2 py-0.5 text-[11.5px]' : 'px-3 py-1 text-[12.5px]',
            status === q.key ? q.on : cn('border-slate-200 bg-white text-slate-600', q.off)
          )}
        >
          {q.label}
        </button>
      ))}
      {current?.sentToMetaAt && <CheckCircle2 size={14} className="text-emerald-500" title="Sent to Meta" />}
      {current?.metaError && <AlertCircle size={14} className="text-rose-500" title={`Not sent to Meta: ${current.metaError}`} />}
    </div>
  );
}
