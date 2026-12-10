import { Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { api } from '../api/client.js';
import { useAuth } from '../store/AuthContext.jsx';

// Shown on the Trips list to people who run lead assignment, when open leads have no Sales
// Person. Says why in plain words and fixes it in one click: switch automatic assignment on
// (it is often simply off) and hand the waiting leads out through the normal rules and limits.

const WHY = {
  held_after_hours: 'it is outside office hours (they go out when the office opens)',
  no_night_shift: 'nobody is on the night shift',
  nobody_available: 'every sales person is at their lead limit, on leave or switched off',
  no_rule: 'no assignment rule matched them',
  auto_off: 'automatic assignment is off',
};

export default function UnassignedLeadsBanner() {
  const { hasRole, can } = useAuth();
  const allowed = hasRole('admin', 'manager') || can('leads.assign');
  const qc = useQueryClient();

  const { data } = useQuery({
    queryKey: ['assignment-status'],
    queryFn: () => api.get('/leads/assignment/status').then((r) => r.data.data),
    enabled: allowed,
    refetchInterval: 60000,
  });

  const fix = useMutation({
    mutationFn: async () => {
      if (!data?.autoAssign) await api.patch('/leads/assignment/settings', { autoAssign: true });
      return api.post('/leads/assignment/share-out', {}).then((r) => r.data.data);
    },
    onSuccess: (r) => {
      const left = r?.left || 0;
      const why = Object.entries(r?.reasons || {})
        .filter(([k]) => k !== 'same_owner')
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => `${n}: ${WHY[k] || k}`)
        .join('; ');
      if (r?.moved) toast.success(`${r.moved} lead${r.moved === 1 ? '' : 's'} given to the sales team`);
      if (left) toast(`${left} still waiting — ${why || 'nobody could take them'}`, { duration: 9000, icon: '⏳' });
      if (!r?.moved && !left) toast.success('Nothing was waiting');
      qc.invalidateQueries({ queryKey: ['assignment-status'] });
      qc.invalidateQueries({ queryKey: ['queries'] });
    },
    onError: (e) => toast.error(e?.response?.data?.message || e.message || 'Could not assign the leads'),
  });

  if (!allowed || !data?.unassigned) return null;
  const n = data.unassigned;

  return (
    <div className="mb-3 flex flex-wrap items-center gap-3 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
      <AlertTriangle size={18} className="shrink-0 text-amber-500" />
      <div className="min-w-0 flex-1">
        <b>{n} open lead{n === 1 ? ' has' : 's have'} no Sales Person.</b>{' '}
        {data.autoAssign
          ? 'They are handed out every 5 minutes as people free up. You can send them now.'
          : 'Automatic assignment is switched off, so new leads are not given to anyone.'}
        {' '}<Link to="/leads/assignment" className="font-medium underline">Assignment settings</Link>
      </div>
      <button onClick={() => fix.mutate()} disabled={fix.isPending} className="btn-primary text-sm">
        {fix.isPending && <Loader2 size={14} className="animate-spin" />}
        {data.autoAssign ? 'Assign now' : 'Turn on & assign'}
      </button>
    </div>
  );
}
