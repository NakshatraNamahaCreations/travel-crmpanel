import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { formatDistanceToNow } from 'date-fns';
import { AlertTriangle, Pause, Play, Plus, Plug, Trash2 } from 'lucide-react';
import { integrationsApi } from '../../api/integrations.js';
import IntegrationLogo from '../../components/leads/IntegrationLogo.jsx';
import DataTable from '../../components/ui/DataTable.jsx';
import { useConfirm } from '../../components/ui/ConfirmProvider.jsx';
import { useAuth } from '../../store/AuthContext.jsx';
import { cn } from '../../lib/cn.js';

const ago = (d) => (d ? formatDistanceToNow(new Date(d), { addSuffix: true }) : 'Never');
const errText = (e) => e?.response?.data?.message || e?.message || 'Something went wrong';

export default function IntegrationsPage() {
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can } = useAuth();
  const canEdit = can('leads.edit');
  const q = useQuery({ queryKey: ['integrations'], queryFn: integrationsApi.list });
  const items = q.data?.items || [];

  const removeMut = useMutation({
    mutationFn: (id) => integrationsApi.remove(id),
    onSuccess: () => { toast.success('Integration deleted'); qc.invalidateQueries({ queryKey: ['integrations'] }); },
    onError: (e) => toast.error(errText(e)),
  });
  const toggleMut = useMutation({
    mutationFn: ({ id, isActive }) => integrationsApi.update(id, { isActive }),
    onSuccess: (r) => { toast.success(r.isActive ? 'Integration resumed' : 'Integration paused'); qc.invalidateQueries({ queryKey: ['integrations'] }); },
    onError: (e) => toast.error(errText(e)),
  });

  const askDelete = async (it) => {
    if (await confirm({
      title: `Delete “${it.name}”?`,
      message: 'Leads already created stay in the CRM as trips. New leads from this integration will be rejected.',
      confirmLabel: 'Delete',
    })) removeMut.mutate(it._id);
  };

  const columns = [
    {
      key: 'name',
      header: 'Integration',
      render: (it) => (
        <Link to={`/leads/integrations/${it._id}`} className="flex items-center gap-3">
          <IntegrationLogo type={it.type} className="h-8 w-8 shrink-0" />
          <span className="min-w-0">
            <span className="block font-semibold text-slate-900 hover:text-brand-700">{it.name}</span>
            <span className="block truncate text-[12px] text-slate-500">
              {it.description || it.typeLabel}
            </span>
          </span>
        </Link>
      ),
    },
    {
      key: 'type',
      header: 'Type',
      render: (it) => (
        <span className="text-slate-600">
          {it.typeLabel}
          {it.type === 'meta' && (
            <span className="block text-[12px] text-slate-400">
              {it.meta?.connected ? `${(it.meta.pages || []).filter((p) => p.enabled).length} page(s) connected` : 'Not connected'}
            </span>
          )}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (it) => (
        <span className="flex flex-wrap gap-1">
          <span className={cn('pill', it.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600')}>
            {it.isActive ? 'Active' : 'Paused'}
          </span>
          {it.stats?.errors > 0 && <span className="pill bg-red-50 text-red-700">{it.stats.errors} errors</span>}
        </span>
      ),
    },
    { key: 'leads', header: 'Leads', thClassName: 'text-right', className: 'text-right font-semibold text-slate-900', render: (it) => it.stats?.leads || 0 },
    { key: 'dups', header: 'Duplicates', thClassName: 'text-right', className: 'text-right text-slate-600', render: (it) => it.stats?.duplicates || 0 },
    { key: 'last', header: 'Last lead', render: (it) => <span className="text-slate-600">{ago(it.stats?.lastLeadAt)}</span> },
    ...(canEdit ? [{
      key: 'actions',
      header: '',
      thClassName: 'w-24',
      render: (it) => (
        <span className="flex justify-end gap-1">
          <button
            type="button"
            title={it.isActive ? 'Pause' : 'Resume'}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
            onClick={() => toggleMut.mutate({ id: it._id, isActive: !it.isActive })}
            disabled={toggleMut.isPending}
          >
            {it.isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
          <button
            type="button"
            title="Delete"
            className="rounded-lg p-1.5 text-red-500 hover:bg-red-50 hover:text-red-700"
            onClick={() => askDelete(it)}
            disabled={removeMut.isPending}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </span>
      ),
    }] : []),
  ];

  return (
    <div className="px-4 py-4 sm:px-6 sm:py-5">
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-h1 text-slate-900">Integrations</h1>
          <p className="mt-1 text-[13px] text-slate-500">
            Leads from Google Ads, Facebook / Instagram and your own website or chatbot arrive here as new trips automatically.
          </p>
        </div>
        {canEdit && (
          <Link to="/leads/integrations/new" className="btn-primary">
            <Plus className="h-4 w-4" /> New Integration
          </Link>
        )}
      </div>

      {q.data?.publicBaseIsLocal && (
        <div className="mb-5 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            The server&apos;s public address is <b>{q.data.publicBaseUrl}</b>, which Google and Meta cannot reach.
            Set <code className="rounded bg-amber-100 px-1">PUBLIC_BASE_URL</code> on the server to its internet address before connecting.
          </p>
        </div>
      )}

      {q.isError ? (
        <div className="card text-[13px] text-red-600">{errText(q.error)}</div>
      ) : !q.isLoading && !items.length ? (
        <div className="card flex flex-col items-center py-14 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <Plug className="h-6 w-6" />
          </span>
          <p className="mt-4 text-h4 text-slate-900">No integrations yet</p>
          <p className="mt-1 max-w-md text-[13px] text-slate-500">
            Connect a Google Ads lead form, a Facebook / Instagram page or your landing page so every enquiry lands in the CRM automatically.
          </p>
          {canEdit && (
            <Link to="/leads/integrations/new" className="btn-primary mt-5">
              <Plus className="h-4 w-4" /> New Integration
            </Link>
          )}
        </div>
      ) : (
        <DataTable columns={columns} rows={items} loading={q.isLoading} />
      )}
    </div>
  );
}
